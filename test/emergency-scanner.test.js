'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const {fakeIndexedDB} = require('./helpers/indexeddb');
const {createHash, randomUUID, webcrypto} = require('node:crypto');
const hash = value => createHash('sha256').update(value).digest('hex');
async function setup({registered=true,signedIn=true,nfc=false,idb=fakeIndexedDB(),network=false,legacy=null}={}){
 const nodes=new Map(),calls=[],events={};let timer,starts=0,stops=0,scan,nfcReader,nfcSignal;
 const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,textContent:'',replaceChildren(){}});return nodes.get(id);};
 const state={registered,signedIn,event:{id:'event-1',name:'Drill',area:'Assembly'},network};
 const sessionRows = new Map(legacy ? [['scanner-pending',JSON.stringify(legacy)]] : []);
 const students = ['student-qr','another-qr','third-qr','AB12CD34','AB00','AB01','AB02'].map((credential,i)=>({id:`student-${i}`,name:'Student',blockId:'b1',...(credential.startsWith('AB') ? {nfcHash:hash(credential)} : {qrHash:hash(credential)})}));
 const context={document:{getElementById:node,createElement:()=>({})},window:{addEventListener:(name,callback)=>events[name]=callback,confirm:()=>true,
   sessionStorage:{getItem:key=>sessionRows.get(key),setItem:(key,value)=>sessionRows.set(key,value),removeItem:key=>sessionRows.delete(key)}},navigator:{},
  indexedDB:idb,structuredClone,queueMicrotask,TextEncoder,Uint8Array,crypto:{randomUUID,subtle:webcrypto.subtle},
  setInterval:fn=>{timer=fn;},
  fetch:async(path,options)=>{
   calls.push({path,options});if(state.network)throw Error('Offline');
   let status=200,data;
   if(path==='/api/scanner/pack'){if(!state.registered){status=401;data={error:'Register this browser after signing in.'};}else data={userId:'u1',name:'Representative',csrf:'device-csrf',event:state.event,students,preparedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+3600000).toISOString(),...state.packOverride};}
   else if(path==='/api/session')data={user:state.signedIn?{id:'u1',name:'Representative'}:null,csrf:'session-csrf'};
   else if(path==='/api/scanner/status')data={transferNeeded:Boolean(state.transferNeeded)};
   else if(path==='/api/scanner/register'){state.registered=true;data={ok:true};}
   else if(path==='/api/scanner/summary'){if(state.countsGate)await state.countsGate;data={eventId:state.event?.id,total:5,safe:2,additional:1,sections:[{id:'b1',label:'Section A',total:3,safe:1,additional:0}]};}
   else if(path==='/api/scanner/checkin'){if(state.failCheckin)throw Error('Connection lost');if(state.checkinGate)await state.checkinGate;if(state.checkinStatus){status=state.checkinStatus;data={error:'Rejected scan'};}else data={name:'Student',section:'Section A',status:state.resultStatus||'confirmed'};}
   else if((path==='/api/scanner/revoke'||path==='/api/scanner/disconnect')){state.registered=false;data={ok:true};}
   else throw Error('Unexpected '+path);
   return {ok:status===200,status,json:async()=>data};
  },Html5Qrcode:class{async start(camera,config,callback){starts++;scan=callback;if(state.cameraGate)await state.cameraGate;}async stop(){stops++;}clear(){}}
 };
 if(nfc){context.AbortController=AbortController;context.NDEFReader=class{constructor(){nfcReader=this;}async scan({signal}){nfcSignal=signal;}};context.window.NDEFReader=context.NDEFReader;}
 vm.createContext(context);
 vm.runInContext(fs.readFileSync('public/js/device-store.js','utf8'),context);
 vm.runInContext(fs.readFileSync('public/js/emergency-scanner.js','utf8'),context);
 // Initial IndexedDB preparation, pack persistence and initial refresh complete.
 await vm.runInContext('storageReady',context);await tick();await tick();
 for(let i=0;i<30&&!vm.runInContext('confirmed && !checking',context);i++)await tick();
 return {state,node,calls,context,idb,events,sessionRows,readQueue:()=>idb.rows.get('emergency-queue')||[],nfcRead:serialNumber=>nfcReader.onreading({serialNumber}),nfcSignal:()=>nfcSignal,refresh:()=>timer(),scan:value=>scan(value),starts:()=>starts,stops:()=>stops};
}
test('registered signed-out phone scans without login and stops when event changes',async()=>{
 const f=await setup({signedIn:false});assert.equal(f.node('setup').hidden,false);assert.equal(f.node('sign-in').hidden,false);assert.equal(f.node('start').hidden,false);
 await f.node('start').onclick();assert.equal(f.starts(),1);
 await f.node('start').onclick();assert.equal(f.starts(),1);
 await f.scan('student-qr');assert.match(f.node('result').textContent,/Arrival recorded/);
 f.state.event={id:'event-2',name:'New drill',area:'New area'};await f.refresh();assert.equal(f.stops(),1);assert.equal(f.node('start').hidden,false);
 const before=f.calls.filter(c=>c.path.endsWith('/checkin')).length;await f.scan('old-camera-qr');assert.equal(f.calls.filter(c=>c.path.endsWith('/checkin')).length,before);
});
test('registered account can revoke; network failures do not become missing registration',async()=>{
 const f=await setup();assert.equal(f.node('revoke').hidden,false);assert.equal(f.node('register').hidden,true);
 f.state.network=true;await f.refresh();assert.match(f.node('status').textContent,/Offline/);assert.equal(f.node('register').hidden,true);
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
 assert.match(f.node('result').textContent,/NFC unavailable/);
 assert.equal(f.node('start').hidden,false);
});

test('uncertain arrivals persist independently and retry their original submission IDs',async()=>{
 const f=await setup();await f.node('start').onclick();f.state.failCheckin=true;
 await f.scan('student-qr');assert.match(f.node('pending').textContent,/1 saved/);
 await f.scan('another-qr');assert.equal(f.readQueue().length,2);
 const originals=structuredClone(f.readQueue());
 f.state.failCheckin=false;await f.node('retry').onclick();
 const requests=f.calls.filter(c=>c.path.endsWith('/checkin')).map(c=>JSON.parse(c.options.body));
 assert.deepEqual(requests[0],requests[1]);
 assert.deepEqual(requests[1],originals[0].body);
 assert.deepEqual(requests[2],originals[1].body);
 assert.equal(f.readQueue().length,0);assert.match(f.node('result').textContent,/Section A/);
});
test('section filter uses expected people counts and keeps additional arrivals separate',async()=>{
 const f=await setup();assert.match(f.node('counts').textContent,/2 accounted for · 3 unaccounted for/);
 f.node('section-filter').value='b1';f.node('section-filter').onchange();
 assert.match(f.node('counts').textContent,/1 accounted for · 2 unaccounted for/);
});
test('old event arrivals upload with their original event and capture time after closure',async()=>{
 const f=await setup();await f.node('start').onclick();f.state.failCheckin=true;await f.scan('student-qr');
 const original=structuredClone(f.readQueue()[0].body);
 f.state.failCheckin=false;f.state.event={id:'event-2'};f.state.resultStatus='review';await f.refresh();
 const requests=f.calls.filter(c=>c.path.endsWith('/checkin'));
 assert.deepEqual(JSON.parse(requests[1].options.body),original);
 assert.equal(f.readQueue().length,0);assert.match(f.node('result').textContent,/administrator review/);
});
test('a new signed-in owner cannot clear another account’s queued arrivals',async()=>{
 const f=await setup();
 await f.context.SafeTapDevice.set('emergency-queue',[{owner:'previous-owner',name:'Student',body:{submissionId:'old-123456789',eventId:'event-1'}}]);
 await vm.runInContext('updateQueue(rows=>rows)',f.context);
 vm.runInContext("session={user:{id:'new-owner'}};busy=false",f.context);
 await f.node('clear-pending').onclick();
 assert.equal(f.readQueue().length,1);
 assert.match(f.node('result').textContent,/original account/);
});

test('slow section counts and slow uploads do not block durable capture of overlapping taps', async () => {
 const f=await setup({nfc:true});await f.node('start-nfc').onclick();
 const counts=Promise.withResolvers(), write=Promise.withResolvers();
 f.state.countsGate=counts.promise;f.state.checkinGate=write.promise;
 const first=f.nfcRead('AB00');await tick();await tick();
 const second=f.nfcRead('AB01'),third=f.nfcRead('AB02');
 await vm.runInContext('captureTask',f.context);
 assert.equal(f.readQueue().length,3);
 write.resolve();await Promise.all([first,second,third]);
 for(let i=0;i<30&&f.calls.filter(c=>c.path.endsWith('/checkin')).length<3;i++)await tick();
 assert.equal(f.calls.filter(c=>c.path.endsWith('/checkin')).length,3);
 counts.resolve();await tick();
});
test('camera permission can be cancelled immediately; a late grant releases its stream', async () => {
 const f=await setup();const permission=Promise.withResolvers();f.state.cameraGate=permission.promise;
 const starting=f.node('start').onclick();await tick();
 assert.equal(f.node('stop').disabled,false);
 await f.node('stop').onclick();
 await f.scan('stale');assert.equal(f.calls.filter(c=>c.path.endsWith('/checkin')).length,0);
 permission.resolve();await starting;
 assert.equal(f.stops(),1);assert.equal(f.node('start').disabled,false);
});
test('missing QR library or synchronous camera failure leaves actionable feedback and allows retry', async () => {
 const f=await setup();delete f.context.Html5Qrcode;
 await f.node('start').onclick();assert.match(f.node('result').textContent,/software is unavailable/);
 f.context.Html5Qrcode=class {start(){throw Error('Camera unavailable');} clear(){}};
 await f.node('start').onclick();assert.match(f.node('result').textContent,/Camera unavailable/);
 assert.equal(f.node('start').disabled,false);assert.equal(f.node('stop').hidden,true);
});
