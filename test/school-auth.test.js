'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {MemoryStore}=require('../src/store');
const D=require('../src/domain');
const {verifyPassword}=require('../src/security');
const {mountSchoolAuth}=require('../src/school-auth');
const {request}=require('./helpers/request');
function setup(googleClaims = {}, sendEmail) {
 const store=new MemoryStore(D.baseDb({demo:true,password:'SafeTapDemo123!'}));
 const user=store.db.users.find(u=>u.role==='admin'), app=express(), sent=[];
 app.use(express.json());
 const auth=mountSchoolAuth({app,store,config:{SCHOOL_EMAIL_DOMAIN:'g.batstate-u.edu.ph',RESEND_API_KEY:'test',EMAIL_FROM:'test@example.com',GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',PUBLIC_APP_URL:'https://spartap.example'},
  authenticate:async req=>{D.need(req.headers['x-admin']==='yes','Sign in.',401);return {user,session:{csrf:'test-csrf'}};},
  originOK:req=>!req.headers.origin || req.headers.origin==='https://spartap.example',
  issueSession:async(req,res,u,redirect)=>redirect?res.redirect('/'):res.json({userId:u.id}),
  sendEmail:sendEmail || (async(email,code)=>sent.push({email,code})),
  verifyGoogle:async(code,flow)=>({email:'staff@g.batstate-u.edu.ph',sub:code,hd:'g.batstate-u.edu.ph',email_verified:true,nonce:flow.nonce,...googleClaims})});
 app.use((error,req,res,next)=>res.status(error.status||500).json({error:error.message}));
 const req=async(path,body,headers={})=>{const r=await request(app,{path:'/api/auth/'+path,method:body?'POST':'GET',headers,body});return {...r,data:r.body.startsWith('{')?JSON.parse(r.body):null};};
 const link=()=>req('links',{email:'staff@g.batstate-u.edu.ph',userId:user.id},{'x-admin':'yes','x-csrf-token':'test-csrf'});
 return {store,user,sent,repo:auth.repo,req,link};
}
test('admin approval, OTP single use, resend, limits, purpose separation and password reset',async()=>{
 const {store,user,sent,repo,req,link}=setup();
 assert.equal((await req('me')).status,401);
 assert.deepEqual((await req('me',undefined,{'x-admin':'yes'})).data,{email:null});
 assert.equal((await req('links')).status,401);
 assert.equal((await req('links',{email:'staff@g.batstate-u.edu.ph',userId:user.id},{'x-admin':'yes'})).status,403);
 assert.equal((await link()).status,200);
 assert.deepEqual((await req('me',undefined,{'x-admin':'yes'})).data,{email:'staff@g.batstate-u.edu.ph'});
 assert.equal((await req('otp/request',{email:'any@gmail.com'})).status,400);
 assert.equal((await req('otp/request',{email:'outsider@g.batstate-u.edu.ph'})).status,200);
 assert.equal(sent.length,0);
 await repo(s=>{s.limits={};});
 const first=await req('otp/request',{email:'staff@g.batstate-u.edu.ph'});
 assert.equal(first.status,200);assert.equal(sent.length,1);
 assert.equal((await req('otp/request',{email:'staff@g.batstate-u.edu.ph'})).status,429);
 const payload={email:sent[0].email,code:sent[0].code,challenge:first.data.challenge};
 assert.equal((await req('otp/verify',{...payload,purpose:'reset',password:'NewPassword123!'})).status,401);
 assert.equal((await req('otp/verify',payload)).status,200);
 assert.equal((await req('otp/verify',payload)).status,401);
 await repo(s=>{s.limits={};});
 const reset=await req('otp/request',{email:payload.email,purpose:'reset'});
 const token='a'.repeat(64);await store.sessions.set(token,{userId:user.id,expires:Date.now()+60000});
 const result=await req('otp/verify',{email:payload.email,purpose:'reset',code:sent.at(-1).code,challenge:reset.data.challenge,password:'NewPassword123!'});
 assert.equal(result.status,200);
 assert.ok(verifyPassword('NewPassword123!',(await store.findUser('id',user.id)).passwordHash));
 assert.ok(await store.sessions.get(token)); // TTL cleanup retains rows; proof binding revokes access.
});
test('OTP locks after five guesses, expires and is invalidated by removal or resend',async()=>{
 const {req,link,repo,sent,user}=setup();await link();
 const send=()=>req('otp/request',{email:'staff@g.batstate-u.edu.ph'});
 let r=await send(),old=sent.at(-1).code;
 for(let i=0;i<5;i++)assert.equal((await req('otp/verify',{email:sent[0].email,code:'wrong',challenge:r.data.challenge})).status,401);
 assert.equal((await req('otp/verify',{email:sent[0].email,code:old,challenge:r.data.challenge})).status,401);
 await repo(s=>{s.limits={};});r=await send();
 await repo(s=>{s.pending['login:staff@g.batstate-u.edu.ph'].expires=0;});
 assert.equal((await req('otp/verify',{email:sent[0].email,code:sent.at(-1).code,challenge:r.data.challenge})).status,401);
 await repo(s=>{s.limits={};});r=await send();const challenge=r.data.challenge;
 await repo(s=>{s.limits={};});await send();
 assert.equal((await req('otp/verify',{email:sent[0].email,code:sent.at(-1).code,challenge})).status,401);
 await req('links',{email:sent[0].email,userId:user.id,remove:true},{'x-admin':'yes','x-csrf-token':'test-csrf'});
 assert.equal((await req('otp/verify',{email:sent[0].email,code:sent.at(-1).code,challenge:r.data.challenge})).status,401);
});
test('Google requires browser-bound state, approved email and stable subject; callback is single use',async()=>{
 const {req,link}=setup();await link();
 const start=await req('google/start');assert.equal(start.status,302);
 const url=new URL(start.headers.location),state=url.searchParams.get('state');
 assert.equal(url.searchParams.get('hd'),'g.batstate-u.edu.ph');assert.equal(url.searchParams.get('code_challenge_method'),'S256');
 const cookie=[start.headers['set-cookie']].flat()[0].split(';')[0];
 assert.equal((await req(`google/callback?state=${state}&code=subject`)).status,403);
 assert.equal((await req(`google/callback?state=${state}&code=subject`,undefined,{cookie})).status,302);
 assert.equal((await req(`google/callback?state=${state}&code=subject`,undefined,{cookie})).status,401);
 const second=await req('google/start'),secondUrl=new URL(second.headers.location),secondCookie=[second.headers['set-cookie']].flat()[0].split(';')[0];
 assert.equal((await req(`google/callback?state=${secondUrl.searchParams.get('state')}&code=different-subject`,undefined,{cookie:secondCookie})).status,403);
});
test('admin can provision a school-email representative for first-time verification',async()=>{
 const {req,store,repo,user}=setup();
 const email=`${'a'.repeat(70)}@g.batstate-u.edu.ph`;
 const body={name:'New Representative',email,blockIds:[store.db.blocks[0].id]};
 assert.equal((await req('representatives',body)).status,401);
 assert.equal((await req('representatives',body,{'x-admin':'yes'})).status,403);
 const created=await req('representatives',body,{'x-admin':'yes','x-csrf-token':'test-csrf'});
 assert.equal(created.status,200);
 const rep=await store.findUser('username',email);
 assert.equal(rep.role,'rep');assert.equal(rep.active,true);
 assert.equal(rep.passwordHash.length>0,true);
 assert.equal(rep.passwordHash.includes('SafeTapDemo123!'),false);
 assert.equal((await repo(s=>s.links[email])).userId,rep.id);
 assert.equal((await req('representatives',body,{'x-admin':'yes','x-csrf-token':'test-csrf'})).status,409);
 assert.equal((await store.findUser('id',user.id)).role,'admin');
});

test('Google callback requires verified school identity, matching nonce and approved link', async () => {
 for (const claims of [{email_verified:false}, {hd:'example.com'}, {nonce:'mismatch'}, {sub:''}, {email:'unlinked@g.batstate-u.edu.ph'}]) {
  const {req,link}=setup(claims);
  await link();
  const start=await req('google/start');
  const state=new URL(start.headers.location).searchParams.get('state');
  const cookie=[start.headers['set-cookie']].flat()[0].split(';')[0];
  const callback=await req('google/callback?code=subject&state='+state,undefined,{cookie});
  assert.equal(callback.status,403);
 }
});

test('state exposes linked emails only for the signed-in user and admin-visible representatives', async t => {
 const {createApplication}=require('../server');
 const store=new MemoryStore(D.baseDb({demo:true,password:'SafeTapDemo123!'}));
 const instance=createApplication(store,{demo:true});
 t.after(()=>instance.close());
 const admin=store.db.users.find(u=>u.role==='admin'), rep=store.db.users.find(u=>u.username==='repit');
 const adminEmail='manager@g.batstate-u.edu.ph', repEmail='representative@g.batstate-u.edu.ph';
 await instance.app.locals.schoolAuthRepository(s=>{
  s.links[adminEmail]={userId:admin.id,googleSub:'private-subject'};
  s.links[repEmail]={userId:rep.id,googleSub:null};
 });
 async function state(user) {
  const login=await request(instance.app,{path:'/api/login',method:'POST',body:{username:user.username,password:'SafeTapDemo123!'}});
  const cookie=[login.headers['set-cookie']].flat()[0].split(';')[0];
  return JSON.parse((await request(instance.app,{path:'/api/state',headers:{cookie}})).body);
 }
 const adminState=await state(admin), repState=await state(rep);
 assert.equal(adminState.user.email,adminEmail);
 assert.equal(adminState.reps.find(u=>u.id===rep.id).email,repEmail);
 assert.equal(repState.user.email,repEmail);
 assert.deepEqual(repState.reps,[]);
 assert.equal(JSON.stringify(repState).includes(adminEmail),false);
 assert.equal(JSON.stringify(adminState).includes('private-subject'),false);
});

test('Google browser failures return to sign-in with distinct retry reasons and consume each flow once',async()=>{
 const {req}=setup();
 const fresh=async()=>{
  const start=await req('google/start');
  return {state:new URL(start.headers.location).searchParams.get('state'),cookie:[start.headers['set-cookie']].flat()[0].split(';')[0]};
 };
 const browser=await req('google/callback?state=invalid',undefined,{accept:'text/html'});
 assert.equal(browser.status,303);assert.equal(browser.headers.location,'/school-login.html?oauth_error=browser');
 let flow=await fresh();
 const denied=await req(`google/callback?state=${flow.state}&error=access_denied`,undefined,{cookie:flow.cookie,accept:'text/html'});
 assert.equal(denied.status,303);assert.equal(denied.headers.location,'/school-login.html?oauth_error=denied');
 const replay=await req(`google/callback?state=${flow.state}&code=subject`,undefined,{cookie:flow.cookie,accept:'text/html'});
 assert.equal(replay.headers.location,'/school-login.html?oauth_error=expired');
 flow=await fresh();
 const incomplete=await req(`google/callback?state=${flow.state}`,undefined,{cookie:flow.cookie,accept:'text/html'});
 assert.equal(incomplete.headers.location,'/school-login.html?oauth_error=incomplete');
 const json=await req('google/callback?state=invalid');
 assert.equal(json.status,403);assert.match(json.data.error,/verification failed/);
});

test('delivery failure restores daily allowance but preserves resend cooldown and network limits', async()=>{
 const {req,link,repo}=setup({},async()=>{throw Error('Provider unavailable');});
 await link();
 const email='staff@g.batstate-u.edu.ph';
 assert.equal((await req('otp/request',{email})).status,502);
 assert.equal((await req('otp/request',{email})).status,429);
 const state=await repo(s=>structuredClone(s));
 assert.equal(state.limits['email:'+email].count,0);
 assert.equal(Object.values(state.limits).find(row=>row.burst).burst,1);
 assert.equal(state.pending['login:'+email],undefined);
});

test('older delivery failure preserves a newer challenge and its quota', async t=>{
 const email='staff@g.batstate-u.edu.ph';
 let begin, fail, sentCode, calls=0;
 const started=new Promise(resolve=>{begin=resolve;});
 const {req,link,repo}=setup({},async (_email,code)=>{
  if (++calls===1) {begin();return new Promise((_resolve,reject)=>{fail=reject;});}
  sentCode=code;
 });
 await link();
 const clock=Date.now();
 t.mock.method(Date,'now',()=>clock);
 const older=req('otp/request',{email});
 await started;
 Date.now.mock.mockImplementation(()=>clock+61000);
 const newer=await req('otp/request',{email});
 assert.equal(newer.status,200);
 fail(Error('Provider failure'));
 assert.equal((await older).status,502);
 assert.equal(await repo(s=>s.limits['email:'+email].count),1);
 assert.equal((await req('otp/verify',{email,challenge:newer.data.challenge,code:sentCode})).status,200);
});
