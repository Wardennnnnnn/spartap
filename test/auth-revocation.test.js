'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createApplication}=require('../server');
const {MemoryStore}=require('../src/store');
const {hashPassword}=require('../src/security');
const D=require('../src/domain');
const {request}=require('./helpers/request');
test('password and account access changes invalidate old sessions even without session deletion',async t=>{
 const store=new MemoryStore(D.baseDb({demo:true,password:'SafeTapDemo123!'})), app=createApplication(store,{demo:true});t.after(()=>app.close());
 const req=(path,body,cookie='')=>request(app.app,{path:'/api/'+path,method:body?'POST':'GET',headers:{cookie},body});
 const cookie=r=>[r.headers['set-cookie']].flat()[0].split(';')[0];
 let login=await req('login',{username:'repit',password:'SafeTapDemo123!'}),saved=cookie(login);
 await store.transact(db=>{db.users.find(u=>u.username==='repit').passwordHash=hashPassword('ChangedPassword123!');});
 assert.equal((await req('me',undefined,saved)).status,401);
 login=await req('login',{username:'repit',password:'ChangedPassword123!'});saved=cookie(login);
 await store.transact(db=>{
  const admin=db.users.find(u=>u.role==='admin'),rep=db.users.find(u=>u.username==='repit');
  D.saveRep(db,admin,{...rep,active:false});D.saveRep(db,admin,{...rep,active:true});
 });
 assert.equal((await req('me',undefined,saved)).status,401);
 assert.equal((await req('login',{username:'repit',password:'ChangedPassword123!'})).status,200);
});
