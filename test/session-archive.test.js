'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createApplication} = require('../server');
const D = require('../src/domain');
const {MemoryStore} = require('../src/store');
const {request} = require('./helpers/request');

test('session archive is scoped, rejects open/active-event sessions and preserves attendance history', async t => {
  const db = D.baseDb({demo:true,password:'SafeTapDemo123!'}), admin = db.users[0];
  const closed = D.openClass(db,admin,{blockId:db.blocks[0].id,roomId:'F3-3'});
  D.updateClass(db,admin,closed.id,{studentId:db.students[0].id,present:true});
  D.updateClass(db,admin,closed.id,{close:true});
  const open = D.openClass(db,admin,{blockId:db.blocks[0].id,roomId:'F3-3'});
  const store = new MemoryStore(db), app = createApplication(store,{demo:true});
  t.after(()=>app.close());
  let session;
  async function post(path,body,csrf=true) {
    const response = await request(app.app,{path:'/api'+path,method:'POST',body,headers:session?{cookie:session.cookie,...(csrf?{'x-csrf-token':session.csrf}:{})}:{}});
    return {...response,data:JSON.parse(response.body)};
  }
  async function login(username) {
    const response=await post('/login',{username,password:'SafeTapDemo123!'});
    session={cookie:[response.headers['set-cookie']].flat()[0].split(';')[0],csrf:response.data.csrf};
  }
  assert.equal((await post('/classes/archive',{ids:[closed.id]})).status,401);
  await login('repit');
  assert.equal((await post('/classes/archive',{ids:[closed.id]})).status,403);
  await login('admin');
  assert.equal((await post('/classes/archive',{ids:[closed.id]},false)).status,403);
  assert.equal((await post('/classes/archive',{ids:[closed.id,open.id]})).status,400);
  assert.equal((await store.read()).classes.find(c=>c.id===closed.id).status,'closed');
  const event=await post('/events',{name:'Archive test',type:'drill',area:'Assembly'});
  assert.equal(event.status,200);
  assert.equal((await post('/classes/archive',{ids:[closed.id]})).status,400);
  await post(`/events/${event.data.id}/close`,{});
  assert.equal((await post('/classes/archive',{ids:[closed.id]})).status,200);
  const saved=await store.read();
  assert.equal(saved.attendance.filter(a=>a.classId===closed.id).length,1);
  assert.equal(saved.classes.find(c=>c.id===closed.id).status,'archived');
  assert.equal(D.snapshot(saved,admin).classes.some(c=>c.id===closed.id),false);
  assert.equal(D.snapshot(saved,admin).closedSessions.some(c=>c.id===closed.id),false);
});
