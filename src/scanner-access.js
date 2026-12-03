'use strict';
const {randomBytes, createHash} = require('node:crypto');
const domain = require('./domain');
const {directoryData} = require('./offline-directory');
const inScannerBuilding = row => domain.buildingId(row) === 'cics';
const activeScannerEvent = db => db.events.find(row => row.status === 'active' && inScannerBuilding(row));
function eventDetails(event) {
  return event ? Object.fromEntries(['id','name','area','type','startedAt'].map(key => [key,event[key]])) : null;
}
const hash = value => createHash('sha256').update(value).digest('hex');
module.exports = function mountScanner({app, store, auth, io}) {
  const memory = new Map();
  const cookieOptions = {httpOnly: true, sameSite: 'strict', secure: process.env.COOKIE_SECURE === '1', path: '/', maxAge: 365 * 86400000};
  const deviceToken = req => String(req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('spartap_scanner='))?.slice(16);
  function lifecycle(row, enabled = true) {
    if (!row) return {status: 'unregistered', lastSeen: null, expiresAt: null};
    const lastSeen = Number(row.lastSeen), expiresAt = Number(row.expiresAt);
    let status = 'inactive';
    if (expiresAt <= Date.now()) status = 'expired';
    else if (enabled && lastSeen >= Date.now() - 5 * 60000) status = 'active';
    return {status, lastSeen: lastSeen ? new Date(lastSeen).toISOString() : null, expiresAt: new Date(expiresAt).toISOString()};
  }
  function registrationState(rows, userId, previousHash) {
    const account = rows.find(row => row.userId === userId);
    const valid = rows.filter(row => Number(row.expiresAt) > Date.now());
    const thisBrowser = valid.some(row => row.userId === userId && row.tokenHash === previousHash);
    const transferNeeded = !thisBrowser && valid.some(row => row.userId === userId || row.tokenHash === previousHash);
    return {account, thisBrowser, transferNeeded};
  }
  const memoryRows = () => [...memory].map(([userId, row]) => ({userId,...row}));
  async function registrationRows(conn, userId, previousHash) {
    if (conn) return (await conn.execute('SELECT userId, tokenHash, lastSeen, expiresAt FROM scanner_devices WHERE userId=? OR tokenHash=?', [userId, previousHash]))[0];
    return memoryRows();
  }
  async function save(userId, row, previousToken, mode) {
    const previousHash = previousToken && /^[a-f0-9]{64}$/.test(previousToken) ? hash(previousToken) : '';
    function mayEnroll(rows) {
      const {thisBrowser, transferNeeded} = registrationState(rows, userId, previousHash);
      if (thisBrowser || mode === 'auto' && transferNeeded) return false;
      domain.need(!transferNeeded || mode === 'transfer', 'Confirm the scanner transfer before registering this browser.', 409);
      return true;
    }
    if (row) {
      row.lastSeen = Date.now();
      row.expiresAt = row.lastSeen + cookieOptions.maxAge;
    }
    if (store.pool) {
      const conn = await store.pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query('SELECT id FROM app_lock WHERE id=1 FOR UPDATE');
        if (row && !mayEnroll(await registrationRows(conn, userId, previousHash))) {
          await conn.commit();
          return false;
        }
        if (row && previousToken && /^[a-f0-9]{64}$/.test(previousToken)) {
          await conn.execute('DELETE FROM scanner_devices WHERE tokenHash = ? AND userId <> ?', [hash(previousToken), userId]);
        }
        if (!row) await conn.execute('DELETE FROM scanner_devices WHERE userId = ?', [userId]);
        else await conn.execute('INSERT INTO scanner_devices (userId, tokenHash, csrf, lastSeen, expiresAt) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE tokenHash=VALUES(tokenHash), csrf=VALUES(csrf), lastSeen=VALUES(lastSeen), expiresAt=VALUES(expiresAt)', [userId, row.tokenHash, row.csrf, row.lastSeen, row.expiresAt]);
        await conn.commit();
      } catch (error) { await conn.rollback(); throw error; }
      finally { conn.release(); }
    } else {
      if (row && !mayEnroll(memoryRows())) return false;
      if (row && previousToken && /^[a-f0-9]{64}$/.test(previousToken)) {
        for (const [owner, registered] of memory) if (owner !== userId && registered.tokenHash === hash(previousToken)) memory.delete(owner);
      }
      if (row) memory.set(userId, row); else memory.delete(userId);
    }
    return true;
  }
  async function device(req) {
    const token = deviceToken(req);
    domain.need(token && /^[a-f0-9]{64}$/.test(token), 'Register this browser after signing in.', 401);
    let row;
    if (store.pool) {
      const [rows] = await store.pool.execute('SELECT userId, csrf, lastSeen, expiresAt FROM scanner_devices WHERE tokenHash = ?', [hash(token)]);
      row = rows[0];
    } else for (const [userId, value] of memory) if (value.tokenHash === hash(token)) row = {...value, userId};
    const user = row && await store.findUser('id', row.userId);
    domain.need(row && Number(row.expiresAt) > Date.now(), 'Scanner registration is missing or expired.', 401);
    domain.need(user?.active, 'Scanner registration is missing or revoked.', 401);
    if (Number(row.lastSeen) < Date.now() - 60000) {
      if (store.pool) await store.pool.execute('UPDATE scanner_devices SET lastSeen=? WHERE tokenHash=? AND userId=?', [Date.now(), hash(token), user.id]);
      else if (memory.get(user.id)?.tokenHash === hash(token)) memory.get(user.id).lastSeen = Date.now();
    }
    return {user, csrf: row.csrf, expiresAt:Number(row.expiresAt)};
  }
  const route = (method, path, fn) => app[method](path, async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    try { await fn(req, res); } catch (error) { next(error); }
  });
  async function listDevices() {
    if (store.pool) { const [rows] = await store.pool.query('SELECT userId, lastSeen, expiresAt FROM scanner_devices'); return rows; }
    return [...memory].map(([userId, {lastSeen, expiresAt}]) => ({userId, lastSeen, expiresAt}));
  }
  async function enroll(req, res, user, mode = 'auto') {
    const token = randomBytes(32).toString('hex'), csrf = randomBytes(24).toString('hex');
    if (await save(user.id, {tokenHash: hash(token), csrf}, deviceToken(req), mode)) res.cookie('spartap_scanner', token, cookieOptions);
  }
  app.locals.scannerAccess = {enroll, list: listDevices, snapshot: () => structuredClone([...memory.entries()]), clear: () => memory.clear()};
  route('get', '/api/scanner/status', async (req, res) => {
    const {user} = await auth.authenticate(req);
    const token = deviceToken(req);
    const previousHash = token ? hash(token) : '';
    const rows = await registrationRows(store.pool, user.id, previousHash);
    const {account, thisBrowser, transferNeeded} = registrationState(rows, user.id, previousHash);
    const details = lifecycle(account);
    res.json({...details, registered: Boolean(account && details.status !== 'expired'), thisBrowser, transferNeeded});
  });
  route('get', '/api/scanner/devices', async (req, res) => {
    const {user} = await auth.authenticate(req); domain.admin(user);
    const db = domain.buildingScope(await store.read(['users','blocks']),req.buildingId || 'cics');
    const devices = (await listDevices()).map(row => {
      const owner = db.users.find(u => u.id === row.userId);
      if (!owner || owner.role === 'rep' && !owner.blockIds.some(id=>db.blocks.some(block=>block.id===id)) || owner.role === 'admin' && (req.buildingId || 'cics') !== 'cics') return null;
      return {userId: row.userId, name: owner?.name || 'Unknown account', username: owner?.username, active: Boolean(owner?.active), ...lifecycle(row, Boolean(owner?.active))};
    }).filter(Boolean);
    res.json({devices});
  });
  route('post', '/api/scanner/register', async (req, res) => {
    const {user, session} = await auth.authenticate(req);
    domain.need(auth.originOK(req) && req.headers['x-csrf-token'] === session.csrf, 'Session verification failed.', 403);
    await enroll(req, res, user, req.body?.confirmTransfer === true ? 'transfer' : 'explicit');
    res.json({ok:true});
  });
  route('post', '/api/scanner/revoke', async (req, res) => {
    const {user, session} = await auth.authenticate(req);
    domain.need(auth.originOK(req) && req.headers['x-csrf-token'] === session.csrf, 'Session verification failed.', 403);
    const target = req.body.userId || user.id;
    domain.need(target === user.id || user.role === 'admin', 'Administrator required.', 403);
    await save(target, null);
    res.json({ok: true});
  });
  route('post', '/api/scanner/disconnect', async (req, res) => {
    const {user, csrf} = await device(req);
    domain.need(auth.originOK(req) && req.headers['x-csrf-token'] === csrf, 'Scanner verification failed.', 403);
    const tokenHash = hash(deviceToken(req));
    if (store.pool) await store.pool.execute('DELETE FROM scanner_devices WHERE userId=? AND tokenHash=?', [user.id, tokenHash]);
    else if (memory.get(user.id)?.tokenHash === tokenHash) memory.delete(user.id);
    const {maxAge, ...clearOptions} = cookieOptions;
    res.clearCookie('spartap_scanner', clearOptions).json({ok:true});
  });
  route('get', '/api/scanner', async (req, res) => {
    const {user, csrf} = await device(req);
    const active = store.scannerEvent ? await store.scannerEvent('cics') : activeScannerEvent(await store.read(['events']));
    res.json({userId: user.id, name: user.name, csrf, event:eventDetails(active)});
  });
  route('get', '/api/scanner/pack', async (req, res) => {
    const {user, csrf, expiresAt} = await device(req);
    const db = await store.read(['students','blocks','events']);
    const active = activeScannerEvent(db);
    const event = eventDetails(active);
    const blocks = active ? db.blocks.filter(inScannerBuilding) : [];
    const blockIds = new Set(blocks.map(block => block.id));
    const directory = directoryData({students:db.students.filter(student => blockIds.has(student.blockId)), blocks});
    const students = directory.students.map(student => ({
      id:student.id, name:student.name, blockId:student.blockId,
      qrHash:student.qrToken ? hash(student.qrToken) : null, nfcHash:student.nfcUid ? hash(student.nfcUid) : null
    }));
    const preparedAt = Date.now();
    res.json({userId:user.id,name:user.name,csrf,event,students,blocks:blocks.map(({id,program,code})=>({id,program,code})),
      preparedAt:new Date(preparedAt).toISOString(),expiresAt:new Date(Math.min(expiresAt,preparedAt+12*3600000)).toISOString()});
  });
  route('get', '/api/scanner/summary', async (req, res) => {
    const {user} = await device(req);
    if (store.scannerSummary) return res.json(await store.scannerSummary('cics'));
    const db = await store.read(['events', 'participants', 'checkins']);
    const event = activeScannerEvent(db);
    if (!event) return res.json({eventId: null, sections: []});
    const summary = domain.eventSummary(db, event.id, user);
    const sections = new Map();
    for (const p of summary.people) {
      if (!sections.has(p.blockId)) sections.set(p.blockId, {id: p.blockId, label: p.blockLabel, total: 0, safe: 0, additional: 0});
      const row = sections.get(p.blockId);
      if (p.expected) { row.total++; if (p.safe) row.safe++; }
      else if (p.safe) row.additional++;
    }
    res.json({eventId: event.id, total: summary.total, safe: summary.safe, additional: summary.additional, sections: [...sections.values()]});
  });
  route('post', '/api/scanner/checkin', async (req, res) => {
    const {user, csrf} = await device(req);
    domain.need(auth.originOK(req) && req.headers['x-csrf-token'] === csrf, 'Scanner verification failed.', 403);
    domain.need(['qr', 'nfc'].includes(req.body.method), 'Scan a QR or NFC credential.');
    const input = {eventId: req.body.eventId, method: req.body.method, credential: req.body.credential, submissionId: req.body.submissionId, capturedAt: req.body.capturedAt ?? domain.now(), studentId: req.body.studentId};
    const tokenHash = hash(deviceToken(req));
    const result = await store.transact(async db => {
      const current = db.users.find(u => u.id === user.id && u.active);
      domain.need(current, 'Account inactive.', 401);
      const event = db.events.find(e => e.id === input.eventId && inScannerBuilding(e));
      domain.need(event, 'Evacuation not found. Refresh the scanner.', 409);
      if (!db.submissions.some(submission => submission.id === input.submissionId)) {
        if (event.status !== 'active') {
          domain.need(event.endedAt && typeof req.body.capturedAt === 'string' && Number.isFinite(Date.parse(req.body.capturedAt)), 'An original capture time is required for a closed evacuation. Ask an administrator to reconcile this scan.', 409);
        }
      }
      return domain.checkin(db, current, input);
    }, {scans: [input], userId: user.id, beforeLoad: async conn => {
      let valid;
      if (conn) {
        const [rows] = await conn.execute('SELECT userId FROM scanner_devices WHERE userId = ? AND tokenHash = ? AND csrf = ? AND expiresAt > ?', [user.id, tokenHash, csrf, Date.now()]);
        valid = rows.length > 0;
      } else valid = memory.get(user.id)?.tokenHash === tokenHash && memory.get(user.id)?.csrf === csrf && memory.get(user.id)?.expiresAt > Date.now();
      domain.need(valid, 'Scanner registration is missing or revoked.', 401);
    }});
    io.emit('invalidate', {at: domain.now()});
    res.json(result);
  });
};
