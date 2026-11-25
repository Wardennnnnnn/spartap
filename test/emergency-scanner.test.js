'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function setup({registered=true,signedIn=true,nfc=false}={}){
 const nodes=new Map(),calls=[];let timer,starts=0,stops=0,scan,nfcReader,nfcSignal;
 const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,textContent:''});return nodes.get(id);};
 const state={registered,signedIn,event:{id:'event-1',name:'Drill',area:'Assembly'},network:false};
 const context={document:{getElementById:node},window:{},setInterval:fn=>{timer=fn;},crypto:{randomUUID:()=> 'test-scan-submission'},
  fetch:async(path,options)=>{
   calls.push({path,options});if(state.network)throw Error('Offline');
   let status=200,data;
   if(path==='/api/scanner'){if(!state.registered){status=401;data={error:'Register this browser after signing in.'};}else data={userId:'u1',name:'Representative',csrf:'device-csrf',event:state.event};}
   else if(path==='/api/session')data={user:state.signedIn?{id:'u1',name:'Representative'}:null,csrf:'session-csrf'};
   else if(path==='/api/scanner/summary')data={eventId:state.event?.id,total:5,safe:2,additional:1,sections:[{id:'b1',label:'Section A',total:3,safe:1,additional:0}]};
   else if(path==='/api/scanner/checkin'){if(state.failCheckin)throw Error('Connection lost');data={name:'Student',section:'Section A',status:'confirmed'};}
   else if(path==='/api/scanner/revoke'){state.registered=false;data={ok:true};}
   return {ok:status===200,status,json:async()=>data};
  },Html5Qrcode:class{async start(camera,config,callback){starts++;scan=callback;}async stop(){stops++;}clear(){}}
 };
 if(nfc){context.AbortController=AbortController;context.NDEFReader=class{constructor(){nfcReader=this;}async scan({signal}){nfcSignal=signal;}};context.window.NDEFReader=context.NDEFReader;}
 vm.runInNewContext(fs.readFileSync('public/js/emergency-scanner.js','utf8'),context);await tick();
 return {state,node,calls,nfcRead:serialNumber=>nfcReader.onreading({serialNumber}),nfcSignal:()=>nfcSignal,refresh:()=>timer(),scan:value=>scan(value),starts:()=>starts,stops:()=>stops};
}
test('registered signed-out phone scans without login and stops when event changes',async()=>{
 const f=await setup({signedIn:false});assert.equal(f.node('start').hidden,false);
 await f.node('start').onclick();assert.equal(f.starts(),1);
 await f.node('start').onclick();assert.equal(f.starts(),1);
 await f.scan('student-qr');assert.match(f.node('result').textContent,/Arrival recorded/);
 f.state.event={id:'event-2',name:'New drill',area:'New area'};await f.refresh();assert.equal(f.stops(),1);assert.equal(f.node('start').hidden,false);
 const before=f.calls.filter(c=>c.path.endsWith('/checkin')).length;await f.scan('old-camera-qr');assert.equal(f.calls.filter(c=>c.path.endsWith('/checkin')).length,before);
});
test('registered account can revoke; network failures do not become missing registration',async()=>{
 const f=await setup();assert.equal(f.node('revoke').hidden,false);assert.equal(f.node('register').hidden,true);
 f.state.network=true;await f.refresh();assert.match(f.node('status').textContent,/Reconnect/);assert.equal(f.node('register').hidden,true);
 f.state.network=false;await f.refresh();await f.node('revoke').onclick();assert.equal(f.node('register').hidden,false);assert.equal(f.node('start').hidden,true);
});
test('guest cannot register and no event means no camera',async()=>{
 const f=await setup({registered:false,signedIn:false});assert.equal(f.node('register').hidden,true);assert.equal(f.node('sign-in').hidden,false);
 f.state.registered=true;f.state.event=null;await f.refresh();assert.equal(f.node('start').hidden,true);assert.equal(f.starts(),0);
});

test('NFC records normalized IDs, suppresses duplicates and stops on event end',async()=>{
 const f=await setup({signedIn:false,nfc:true});
 await f.node('start-nfc').onclick();
 assert.equal(f.node('start').hidden,true);
 await f.nfcRead('ab:12:cd:34');
 await f.nfcRead('ab:12:cd:34');
 const requests=f.calls.filter(c=>c.path.endsWith('/checkin'));
 assert.equal(requests.length,1);
 assert.equal(JSON.parse(requests[0].options.body).method,'nfc');
 assert.equal(JSON.parse(requests[0].options.body).credential,'AB12CD34');
 f.state.event=null;await f.refresh();assert.equal(f.nfcSignal().aborted,true);
 await f.nfcRead('ab:12:cd:35');
 assert.equal(f.calls.filter(c=>c.path.endsWith('/checkin')).length,1);
});
test('unsupported NFC gives a QR fallback',async()=>{
 const f=await setup();await f.node('start-nfc').onclick();
 assert.match(f.node('result').textContent,/NFC is unavailable/);
 assert.equal(f.node('start').hidden,false);
});

test('uncertain arrival retries the same submission and blocks additional scans',async()=>{
 const f=await setup();await f.node('start').onclick();f.state.failCheckin=true;
 await f.scan('student-qr');assert.match(f.node('pending').textContent,/not yet confirmed/);
 await f.scan('another-qr');assert.equal(f.calls.filter(c=>c.path.endsWith('/checkin')).length,1);
 f.state.failCheckin=false;await f.node('retry').onclick();
 const requests=f.calls.filter(c=>c.path.endsWith('/checkin'));
 assert.deepEqual(JSON.parse(requests[0].options.body),JSON.parse(requests[1].options.body));
 assert.equal(f.node('pending').textContent,'');assert.match(f.node('result').textContent,/Section A/);
});
test('section filter uses expected people counts and keeps additional arrivals separate',async()=>{
 const f=await setup();assert.match(f.node('counts').textContent,/2 accounted for · 3 not yet/);
 f.node('section-filter').value='b1';f.node('section-filter').onchange();
 assert.match(f.node('counts').textContent,/1 accounted for · 2 not yet/);
});
test('pending arrival cannot be applied to a new event',async()=>{
 const f=await setup();await f.node('start').onclick();f.state.failCheckin=true;await f.scan('student-qr');
 f.state.failCheckin=false;f.state.event={id:'event-2'};await f.refresh();await f.node('retry').onclick();
 assert.equal(f.calls.filter(c=>c.path.endsWith('/checkin')).length,1);
 assert.match(f.node('result').textContent,/ended event/);
});
