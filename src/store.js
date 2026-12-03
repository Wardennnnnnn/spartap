'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const syncFs = require('node:fs');
const {MemorySessionStore, MysqlSessionStore, sessionMigration, deviceMigration} = require('./sessions');
const {
  schema,
  migrations
} = require('./schema');
const {
  TABLES,
  baseDb
} = require('./domain');
function decodeRow(table, row) {
  return Object.fromEntries(Object.entries(schema[table]).map(([field, type]) => {
    let value = row[field];
    if (type === 'JSON' && typeof value === 'string') value = JSON.parse(value);
    if (type === 'BOOLEAN') value = Boolean(value);
    return [field, value];
  }));
}
class MemoryStore {
  constructor(db, file = null) {
    this.db = structuredClone(db);
    for (const user of this.db.users) user.authEpoch ??= '';
    this.file = file;
    this.tail = Promise.resolve();
    this.sessions = new MemorySessionStore();
  }
  read(tables = TABLES) {
    return this.tail.then(() => Object.fromEntries(TABLES.map(table => [table, tables.includes(table) ? structuredClone(this.db[table]) : []])));
  }
  async findUser(field, value) {
    if (!['id', 'username'].includes(field)) throw new Error('Invalid user lookup.');
    await this.tail;
    return structuredClone(this.db.users.find(user => user[field] === value));
  }
  transact(fn, options = {}) {
    const job = this.tail.then(async () => {
      await options.beforeLoad?.();
      const next = structuredClone(this.db);
      const result = await fn(next);
      if (this.file) {
        await fs.mkdir(path.dirname(this.file), {
          recursive: true
        });
        await fs.writeFile(`${this.file}.tmp`, JSON.stringify(next));
        await fs.rename(`${this.file}.tmp`, this.file);
      }
      this.db = next;
      return result;
    });
    this.tail = job.catch(() => {});
    return job;
  }
  async ping() {}
  async close() {}
}
class MysqlStore {
  constructor(pool) {
    this.pool = pool;
    this.sessions = new MysqlSessionStore(pool);
  }
  async scannerEvent(selected = 'cics') {
    const [rows] = await this.pool.query("SELECT id, name, area, type, startedAt, buildingId FROM events WHERE status='active' AND COALESCE(buildingId,'cics')=? LIMIT 1", [selected]);
    return rows[0] || null;
  }
  async scannerSummary(selected = 'cics') {
    // One snapshot of the current event. A left join retains drills with no participants.
    const [rows] = await this.pool.query(`
      SELECT e.id AS eventId, p.blockId AS id, MIN(p.blockLabel) AS label,
        COUNT(CASE WHEN p.expected THEN 1 END) AS total,
        COUNT(CASE WHEN p.expected AND c.status = 'confirmed' THEN 1 END) AS safe,
        COUNT(CASE WHEN NOT p.expected AND c.status = 'confirmed' THEN 1 END) AS additional
      FROM (SELECT id FROM events WHERE status = 'active' AND COALESCE(buildingId,'cics')=? LIMIT 1) AS e
      LEFT JOIN participants AS p ON p.eventId = e.id
      LEFT JOIN checkins AS c ON c.eventId = p.eventId AND c.studentId = p.studentId
      GROUP BY e.id, p.blockId ORDER BY label, id`, [selected]);
    if (!rows.length) return {eventId: null, sections: []};
    const summary = {eventId: rows[0].eventId, total: 0, safe: 0, additional: 0, sections: []};
    for (const row of rows) {
      if (row.id === null) continue;
      const section = {id: row.id, label: row.label, total: Number(row.total), safe: Number(row.safe), additional: Number(row.additional)};
      summary.sections.push(section);
      summary.total += section.total;
      summary.safe += section.safe;
      summary.additional += section.additional;
    }
    return summary;
  }
  async findUser(field, value) {
    if (!['id', 'username'].includes(field)) throw new Error('Invalid user lookup.');
    const [rows] = await this.pool.execute(`SELECT * FROM users WHERE \`${field}\` = ? LIMIT 1`, [value]);
    return rows[0] ? decodeRow('users', rows[0]) : undefined;
  }
  async load(conn, tables = TABLES) {
    const db = Object.fromEntries(TABLES.map(table => [table, []]));
    for (const table of tables) {
      if (!TABLES.includes(table)) throw new Error('Invalid table.');
      const [rows] = await conn.query(`SELECT * FROM \`${table}\``);
      db[table] = rows.map(row => decodeRow(table, row));
    }
    return db;
  }
  async read(tables = TABLES) {
    const conn = await this.pool.getConnection();
    try {
      await conn.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await conn.beginTransaction();
      const db = await this.load(conn, tables);
      await conn.commit();
      return db;
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  }
  async transact(fn, options = {}) {
    const conn = await this.pool.getConnection();
    try {
      // TiDB's repeatable-read snapshot starts before a waiting write lock is
      // acquired. Read committed makes the reads below see the previous lock
      // holder's committed arrivals. app_lock still serializes domain writes.
      await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
      await conn.beginTransaction();
      await conn.query('SELECT id FROM app_lock WHERE id=1 FOR UPDATE');
      await options.beforeLoad?.(conn);
      const before = options.scans
        ? await require('./scan-data').loadScanData(conn, options.scans, options.userId, decodeRow)
        : await this.load(conn),
        next = structuredClone(before);
      const result = await fn(next);
      for (const table of TABLES) {
        const fields = Object.keys(schema[table]);
        const previous = new Map(before[table].map(r => [r.id, JSON.stringify(r)]));
        const changed = next[table].filter(row => previous.get(row.id) !== JSON.stringify(row));
        for (let offset = 0; offset < changed.length; offset += 100) {
          const batch = changed.slice(offset, offset + 100);
          const values = batch.flatMap(row => fields.map(key => schema[table][key] === 'JSON' ? JSON.stringify(row[key]) : row[key] ?? null));
          const placeholders = batch.map(() => `(${fields.map(() => '?').join(',')})`).join(',');
          await conn.execute(`INSERT INTO \`${table}\` (${fields.map(key => '\`' + key + '\`').join(',')}) VALUES ${placeholders} ON DUPLICATE KEY UPDATE ${fields.filter(key => key !== 'id').map(key => '\`' + key + '\`=VALUES(\`' + key + '\`)').join(',')}`, values);
        }
      }
      await options.beforeCommit?.(next, conn, result);
      await conn.commit();
      return result;
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  }
  async ping() { await this.pool.query('SELECT 1'); }
  async close() {
    await this.pool.end();
  }
}
function poolConfig(env = process.env) {
  if (env.DB_SSL && !['0', '1'].includes(env.DB_SSL)) throw new Error('DB_SSL must be 0 or 1.');
  let ssl;
  if (env.DB_SSL === '1') {
    if (!env.DB_SSL_CA_FILE) throw new Error('DB_SSL_CA_FILE is required when DB_SSL=1.');
    try {
      const ca = syncFs.readFileSync(env.DB_SSL_CA_FILE, 'utf8');
      const certificates = ca.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g);
      if (!certificates?.length) throw new Error('Invalid certificate');
      for (const certificate of certificates) new (require('node:crypto').X509Certificate)(certificate);
      require('node:tls').createSecureContext({ca});
      ssl = {ca, rejectUnauthorized: true, verifyIdentity: true};
    } catch { throw new Error('Unable to load a valid database CA certificate. Check DB_SSL_CA_FILE.'); }
  }
  return {
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || 'safetap',
    password: env.DB_PASSWORD,
    database: env.DB_NAME || 'safetap',
    connectionLimit: 5,
    charset: 'utf8mb4',
    connectTimeout: 10000,
    ...(ssl ? {ssl} : {})
  };
}
async function mysqlPool() {
  let mysql;
  try {
    mysql = require('mysql2/promise');
  } catch {
    throw new Error('mysql2 is not installed. Run npm install. For an explicitly labeled local demo, run npm run demo.');
  }
  return mysql.createPool(poolConfig());
}
async function ensureAuthEpoch(pool) {
  const [columns] = await pool.query("SHOW COLUMNS FROM users LIKE 'authEpoch'");
  if (columns.length) return;
  try { await pool.query("ALTER TABLE users ADD COLUMN authEpoch VARCHAR(40) DEFAULT ''"); }
  catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
}
async function ensureDeviceLifecycle(pool) {
  await pool.query(deviceMigration);
  const [columns] = await pool.query('SHOW COLUMNS FROM scanner_devices');
  for (const field of ['lastSeen', 'expiresAt']) {
    if (columns.some(column => column.Field === field)) continue;
    try { await pool.query(`ALTER TABLE scanner_devices ADD COLUMN ${field} BIGINT DEFAULT NULL`); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  // Older registrations have no issuance timestamp. Their original browser cookies still expire normally.
  await pool.execute('UPDATE scanner_devices SET expiresAt=? WHERE expiresAt IS NULL', [Date.now() + 365 * 86400000]);
}
async function ensureBuildingOwnership(pool) {
  for (const table of ['blocks', 'rooms', 'events', 'audit']) {
    const [columns] = await pool.query(`SHOW COLUMNS FROM ${table} LIKE 'buildingId'`);
    if (columns.length) continue;
    try { await pool.query(`ALTER TABLE ${table} ADD COLUMN buildingId VARCHAR(40) NOT NULL DEFAULT 'cics'`); }
    catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
  }
  const [indexes] = await pool.query('SHOW INDEX FROM blocks');
  const groups = new Map();
  for (const index of indexes) {
    if (Number(index.Non_unique) || index.Key_name === 'PRIMARY') continue;
    if (!groups.has(index.Key_name)) groups.set(index.Key_name, []);
    groups.get(index.Key_name)[Number(index.Seq_in_index) - 1] = index.Column_name;
  }
  const target = ['buildingId', 'program', 'code', 'term'];
  if (![...groups.values()].some(columns => JSON.stringify(columns) === JSON.stringify(target))) {
    await pool.query('ALTER TABLE blocks ADD UNIQUE KEY building_program_code_term (buildingId,program,code,term)');
  }
  for (const [name, columns] of groups) {
    if (JSON.stringify(columns) === JSON.stringify(['program', 'code', 'term'])) await pool.query('ALTER TABLE blocks DROP INDEX `' + name.replaceAll('`', '``') + '`');
  }
}
async function migrate(pool) {
  for (const sql of [...migrations, sessionMigration]) await pool.query(sql);
  await ensureAuthEpoch(pool);
  await ensureBuildingOwnership(pool);
  await ensureDeviceLifecycle(pool);
}
async function initialize() {
  const pool = await mysqlPool();
  try {
    await migrate(pool);
    const store = new MysqlStore(pool);
    await store.transact(db => {
      if (db.users.length) return;
      if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) throw new Error('Set ADMIN_PASSWORD to at least 12 characters before initialization.');
      const seed = baseDb({
        username: process.env.ADMIN_USERNAME || 'admin',
        password: process.env.ADMIN_PASSWORD
      });
      for (const t of TABLES) db[t] = seed[t];
    });
  } finally {
    await pool.end();
  }
}
async function createStore({
  demo = false
} = {}) {
  if (demo) {
    const file = path.join(__dirname, '../.runtime/demo.json');
    let db;
    try {
      db = JSON.parse(await fs.readFile(file, 'utf8'));
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
      db = baseDb({
        demo: true,
        password: 'SafeTapDemo123!'
      });
    }
    return new MemoryStore(db, file);
  }
  const pool = await mysqlPool();
  try {
    await pool.query('SELECT id FROM app_lock LIMIT 1');
    await ensureAuthEpoch(pool);
  await ensureBuildingOwnership(pool);
    await ensureDeviceLifecycle(pool);
    try {
      await pool.query('SELECT tokenHash FROM app_sessions LIMIT 0');
    } catch (error) {
      if (error.code !== 'ER_NO_SUCH_TABLE') throw error;
      // Additive upgrade for existing Fedora installs; no domain records seeded.
      await pool.query(sessionMigration);
    }
  } catch (error) {
    await pool.end();
    if (error.code === 'ER_NO_SUCH_TABLE') throw new Error('Database schema is not ready. Run npm run db:migrate before starting SafeTap.');
    throw error;
  }
  return new MysqlStore(pool);
}
module.exports = {
  MemoryStore,
  MysqlStore,
  createStore,
  initialize,
  migrate,
  mysqlPool,
  poolConfig
};
