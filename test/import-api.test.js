'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createApplication} = require('../server');
const D = require('../src/domain');
const {MemoryStore} = require('../src/store');
const {request} = require('./helpers/request');

test('student import authenticates, saves all rows, and rolls the whole batch back on invalid or duplicate rows', async t => {
  const db = D.baseDb({demo:true, password:'SafeTapDemo123!'});
  const store = new MemoryStore(db);
  const instance = createApplication(store, {demo:true});
  t.after(() => instance.close());
  let session;
  async function post(path, body) {
    const response = await request(instance.app, {
      path:'/api' + path, method:'POST', body,
      headers:session ? {cookie:session.cookie, 'x-csrf-token':session.csrf} : {}
    });
    return {...response, data:JSON.parse(response.body)};
  }
  assert.equal((await post('/students/import', {rows:[]})).status, 401);
  const login = await post('/login', {username:'admin', password:'SafeTapDemo123!'});
  session = {cookie:[login.headers['set-cookie']].flat()[0].split(';')[0], csrf:login.data.csrf};
  const row = (number, overrides = {}) => ({studentNumber:number, name:'Doe, Jamie', blockId:db.blocks[0].id, ...overrides});
  const saved = await post('/students/import', {rows:[row('IMPORT-1', {nfcUid:'04:a1:b2:c3'}), row('IMPORT-2')]});
  assert.equal(saved.status, 200);
  assert.equal(saved.data.count, 2);
  let current = await store.read();
  assert.equal(current.students.find(s => s.studentNumber === 'IMPORT-1').nfcUid, '04A1B2C3');
  const expectedCount = current.students.length;
  for (const rows of [
    [row('ROLLBACK-1'), row('IMPORT-1')],
    [row('ROLLBACK-2'), row('BAD-NFC', {nfcUid:'not hex'})],
    [row('ROLLBACK-3'), row('BAD-BLOCK', {blockId:'missing'})],
    [row('ROLLBACK-4'), null],
    [row('ROLLBACK-5'), row('ROLLBACK-5')]
  ]) {
    const response = await post('/students/import', {rows});
    assert.equal(response.status, rows[1]?.blockId === 'missing' ? 404 : 400);
    assert.match(response.data.error, /CSV row 3/);
    current = await store.read();
    assert.equal(current.students.length, expectedCount);
    assert.equal(current.students.some(s => s.studentNumber.startsWith('ROLLBACK-')), false);
  }
  assert.equal((await post('/students/import', {rows:[]})).status, 400);
  assert.equal((await post('/students/import', {rows:Array.from({length:1001}, (_, i) => row(`LIMIT-${i}`))})).status, 400);
  const rep = await post('/login', {username:'repit', password:'SafeTapDemo123!'});
  session = {cookie:[rep.headers['set-cookie']].flat()[0].split(';')[0], csrf:rep.data.csrf};
  assert.equal((await post('/students/import', {rows:[row('REP-IMPORT')]})).status, 403);
});
