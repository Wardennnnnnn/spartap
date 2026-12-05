'use strict';

const domain = require('../domain');

function scanBatch(req) {
  const scans = req.body?.scans;
  domain.need(Array.isArray(scans) && scans.length <= 100, 'Sync at most 100 records per batch.');
  domain.need(scans.every(scan => scan && typeof scan === 'object' && !Array.isArray(scan)), 'Invalid scan record.');
  return scans;
}

module.exports = function mountAttendanceRoutes({mutation}) {
  mutation('/api/classes', (db, user, req) => domain.openClass(db, user, {...req.body, buildingId:req.buildingId || req.body.buildingId || 'cics'}));
  mutation('/api/classes/archive', (db, user, req) => {
    domain.admin(user);
    const selected = req.buildingId || 'cics';
    domain.need(!db.events.some(event => event.status === 'active' && domain.buildingId(event) === selected), 'End the evacuation before archiving sessions.');
    const ids = req.body.ids;
    domain.need(Array.isArray(ids) && ids.length > 0 && ids.length <= 500 && ids.every(id => typeof id === 'string'), 'Select up to 500 closed sessions.');
    const rows = [...new Set(ids)].map(id => domain.byId(db.classes, id, 'Class session'));
    domain.need(rows.every(row => domain.buildingId(domain.byId(db.blocks, row.blockId)) === selected), 'Session belongs to another building.', 403);
    domain.need(rows.every(row => row.status === 'closed' || row.status === 'open' && row.date < domain.day()), 'Only closed or stale sessions can be archived.');
    for (const row of rows) row.status = 'archived';
    domain.audit(db, user, 'classes.archived', rows.map(row => row.id).join(', '), domain.buildingId(domain.byId(db.blocks, rows[0].blockId)));
    return {archived: rows.length};
  });
  mutation('/api/classes/:id', (db, user, req) => domain.updateClass(db, user, req.params.id, req.body));
  mutation('/api/events', (db, user, req) => domain.startEvent(db, user, {...req.body, buildingId:req.buildingId || req.body.buildingId || 'cics'}));
  mutation('/api/events/:id/close', (db, user, req) => {
    domain.admin(user);
    const e = domain.byId(db.events, req.params.id);
    domain.need(e.status === 'active', 'Event is already closed.');
    e.status = 'closed';
    e.endedAt = domain.now();
    domain.audit(db, user, 'event.closed', e.name, domain.buildingId(e));
    return e;
  });
  mutation('/api/events/:id/baseline', (db, user, req) => domain.correctBaseline(db, user, req.params.id, req.body));
  mutation('/api/checkins', (db, user, req) => domain.checkin(db, user, req.body), req => scanBatch({body: {scans: [req.body]}}));
  mutation('/api/checkins/:id/review', (db, user, req) => domain.reviewCheckin(db, user, req.params.id, req.body));
  mutation('/api/sync', (db, user, req) => {
    domain.need(Array.isArray(req.body.scans) && req.body.scans.length <= 100, 'Sync at most 100 records per batch.');
    return {
      results: req.body.scans.map(scan => {
        try {
          return {
            submissionId: scan.submissionId,
            ...domain.checkin(db, user, scan)
          };
        } catch (e) {
          if (!e.status) throw e;
          return {
            submissionId: scan.submissionId,
            status: 'rejected',
            error: e.message
          };
        }
      })
    };
  }, scanBatch);
};
