const { AuditLog } = require('../models');

async function recordAudit({ actor, action, entity, entityId, before = null, after = null, ip = '' }) {
  return AuditLog.create({
    actor,
    action,
    entity,
    entityId,
    before,
    after,
    ip,
  });
}

module.exports = { recordAudit };
