'use strict';
const D = require('../../src/domain');
const {MemoryStore} = require('../../src/store');
const {createApplication} = require('../../server');
const db = D.baseDb({demo: true, password: 'SafeTapDemo123!'});
D.startEvent(db, db.users[0], {name: 'Browser test evacuation', area: 'Assembly point', type: 'drill'});
const instance = createApplication(new MemoryStore(db), {demo: true});
instance.server.listen(3107, '127.0.0.1');
process.on('SIGTERM', () => instance.close().then(() => process.exit()));
