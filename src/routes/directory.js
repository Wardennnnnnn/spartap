'use strict';

const {randomBytes} = require('node:crypto');
const domain = require('../domain');

module.exports = function mountDirectoryRoutes({mutation}) {
  mutation('/api/students', (db, user, req) => domain.saveStudent(db, user, req.body));
  mutation('/api/students/import', (db, user, req) => {
    domain.admin(user);
    domain.need(Array.isArray(req.body.rows) && req.body.rows.length > 0 && req.body.rows.length <= 1000, 'Import 1–1000 records.');
    return {
      count: req.body.rows.map((row, index) => {
        domain.need(row && typeof row === 'object' && !Array.isArray(row), `CSV row ${index + 2} must be a student record.`);
        try {
          return domain.saveStudent(db, user, row);
        } catch (error) {
          if (error.status) error.message = `CSV row ${index + 2}: ${error.message}`;
          throw error;
        }
      }).length
    };
  });
  mutation('/api/students/:id/rotate-qr', (db, user, req) => {
    domain.admin(user);
    const s = domain.byId(db.students, req.params.id);
    domain.protectExpectedStudent(db, s.id);
    s.qrToken = randomBytes(24).toString('hex');
    domain.audit(db, user, 'qr.rotated', s.studentNumber, domain.buildingId(domain.byId(db.blocks,s.blockId)));
    return {
      ok: true
    };
  });
  mutation('/api/blocks', (db, user, req) => domain.saveBlock(db, user, {...req.body, buildingId:req.buildingId || req.body.buildingId || 'cics'}));
  mutation('/api/reps', (db, user, req) => domain.saveRep(db, user, req.body));
};
