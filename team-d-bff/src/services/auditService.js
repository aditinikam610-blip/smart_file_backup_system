// src/services/auditService.js

const db = require("../utils/db");
const teamCClient = require("../clients/teamCClient");
const sseManager = require("../utils/sse");

async function recordEvent({ actor, role, action, resource, correlation_id, result = "SUCCESS" }) {
  const entry = {
    timestamp: new Date().toISOString(),
    user: actor || "unknown",
    role: role || "Employee",
    action: action || "UNKNOWN_ACTION",
    resource: resource || "N/A",
    result: result,
    correlation_id: correlation_id || "corr_sys",
  };

  if (!db.data.auditLog) {
    db.data.auditLog = [];
  }
  db.data.auditLog.unshift(entry);
  db.save();

  sseManager.broadcast({
    type: "audit_created",
    data: entry,
  });

  return entry;
}

function toArray(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.data?.items)) return response.data.items;
  return [];
}

async function getAuditLogs(reqCorrelationId, user) {
  const teamCOptions = { user, correlationId: reqCorrelationId };
  const log = toArray(await teamCClient.getAuditLog(teamCOptions));

  // Team C stores only actor_id. Resolve names when the caller may list users (IT Admin);
  // Auditors are not allowed to, so they fall back to "User #id".
  const names = new Map();
  try {
    const users = toArray(await teamCClient.getUsers(teamCOptions));
    users.forEach((u) => names.set(String(u.user_id), { name: u.username || u.name, role: u.role || u.role_name }));
  } catch (_) { /* not permitted or unavailable */ }

  const formattedLogs = log.map((item) => {
    const who = item.actor_id !== undefined ? names.get(String(item.actor_id)) : null;
    return {
      timestamp: item.timestamp || item.created_at || new Date().toISOString(),
      user: item.user || item.actor || who?.name || (item.actor_id !== undefined ? `User #${item.actor_id}` : "unknown"),
      role: item.role || who?.role || "—",
      action: item.action || "UNKNOWN_ACTION",
      resource:
        item.resource || item.target ||
        (item.entity_type ? `${item.entity_type}${item.entity_id != null ? ` #${item.entity_id}` : ""}` : "N/A"),
      result: item.result || "SUCCESS",
      correlation_id: item.correlation_id || reqCorrelationId || "corr_audit_sys",
    };
  });

  return { items: formattedLogs };
}

module.exports = {
  recordEvent,
  getAuditLogs,
};
