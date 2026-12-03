'use strict';
const {randomBytes, createHash} = require('node:crypto');
const domain = require('./domain');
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
  async function save(userId, row, previousToken) {
    if (row) {
      row.lastSeen = Date.now();
      row.expiresAt = row.lastSeen + cookieOptions.maxAge;
    }
    if (store.pool) {
      const conn = await store.pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query('SELECT id FROM app_lock WHERE id=1 FOR UPDATE');
        if (row && previousToken && /^[a-f0-9]{64}$/.test(previousToken)) {
          await conn.execute('DELETE FROM scanner_devices WHERE tokenHash = ? AND userId <> ?', [hash(previousToken), userId]);
        }
        if (!row) await conn.execute('DELETE FROM scanner_devices WHERE userId = ?', [userId]);
        else await conn.execute('INSERT INTO scanner_devices (userId, tokenHash, csrf, lastSeen, expiresAt) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE tokenHash=VALUES(tokenHash), csrf=VALUES(csrf), lastSeen=VALUES(lastSeen), expiresAt=VALUES(expiresAt)', [userId, row.tokenHash, row.csrf, row.lastSeen, row.expiresAt]);
        await conn.commit();
      } catch (error) { await conn.rollback(); throw error; }
      finally { conn.release(); }
    } else {
      if (row && previousToken && /^[a-f0-9]{64}$/.test(previousToken)) {
        for (const [owner, registered] of memory) if (owner !== userId && registered.tokenHash === hash(previousToken)) memory.delete(owner);
      }
      if (row) memory.set(userId, row); else memory.delete(userId);
    }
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
    return {user, csrf: row.csrf};
  }
  const route = (method, path, fn) => app[method](path, async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    try { await fn(req, res); } catch (error) { next(error); }
  });
  async function listDevices() {
    if (store.pool) { const [rows] = await store.pool.query('SELECT userId, lastSeen, expiresAt FROM scanner_devices'); return rows; }
    return [...memory].map(([userId, {lastSeen, expiresAt}]) => ({userId, lastSeen, expiresAt}));
  }
  async function enroll(req, res, user) {
    try { if ((await device(req)).user.id === user.id) return; } catch (error) { if (error.status !== 401) throw error; }
    const token = randomBytes(32).toString('hex'), csrf = randomBytes(24).toString('hex');
    await save(user.id, {tokenHash: hash(token), csrf}, deviceToken(req));
    res.cookie('spartap_scanner', token, cookieOptions);
  }
  app.locals.scannerAccess = {enroll, list: listDevices, snapshot: () => structuredClone([...memory.entries()]), clear: () => memory.clear()};
  route('get', '/api/scanner/status', async (req, res) => {
    const {user} = await auth.authenticate(req);
    const row = store.pool
      ? (await store.pool.execute('SELECT tokenHash, lastSeen, expiresAt FROM scanner_devices WHERE userId = ?', [user.id]))[0][0]
      : memory.get(user.id);
    const token = deviceToken(req);
    const details = lifecycle(row);
    const registered = Boolean(row && details.status !== 'expired');
    res.json({...details, registered, thisBrowser: Boolean(registered && token && row.tokenHash === hash(token))});
  });
  route('get', '/api/scanner/devices', async (req, res) => {
    const {user} = await auth.authenticate(req); domain.admin(user);
    const db = await store.read(['users']);
    const devices = (await listDevices()).map(row => {
      const owner = db.users.find(u => u.id === row.userId);
      return {userId: row.userId, name: owner?.name || 'Unknown account', username: owner?.username, active: Boolean(owner?.active), ...lifecycle(row, Boolean(owner?.active))};
    });
    res.json({devices});
  });
  route('post', '/api/scanner/register', async (req, res) => {
    const {user, session} = await auth.authenticate(req);
    domain.need(auth.originOK(req) && req.headers['x-csrf-token'] === session.csrf, 'Session verification failed.', 403);
    const token = randomBytes(32).toString('hex'), csrf = randomBytes(24).toString('hex');
    await save(user.id, {tokenHash: hash(token), csrf}, deviceToken(req));
    res.cookie('spartap_scanner', token, cookieOptions).json({ok: true});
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
    let event;
    if (store.scannerEvent) event = await store.scannerEvent();
    else {
      const db = await store.read(['events']);
      const active = db.events.find(e => e.status === 'active');
      event = active ? Object.fromEntries(['id', 'name', 'area', 'type', 'startedAt'].map(key => [key, active[key]])) : null;
    }
    res.json({userId: user.id, name: user.name, csrf, event});
  });
  route('get', '/api/scanner/summary', async (req, res) => {
    const {user} = await device(req);
    if (store.scannerSummary) return res.json(await store.scannerSummary());
    const db = await store.read(['events', 'participants', 'checkins']);
    const event = db.events.find(e => e.status === 'active');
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
    const input = {eventId: req.body.eventId, method: req.body.method, credential: req.body.credential, submissionId: req.body.submissionId, capturedAt: domain.now()};
    const tokenHash = hash(deviceToken(req));
    const result = await store.transact(async db => {
      const current = db.users.find(u => u.id === user.id && u.active);
      domain.need(current, 'Account inactive.', 401);
      const event = db.events.find(e => e.id === req.body.eventId && e.status === 'active');
      domain.need(event, 'No active evacuation. Refresh the scanner.', 409);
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
