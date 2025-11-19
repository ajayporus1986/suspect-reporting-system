
import { SecurityLog, AuditLog } from '../types';

const SECURITY_LOG_KEY = 'security_log_db';
const AUDIT_LOG_KEY = 'audit_log_db';

export const generateId = () => Math.random().toString(36).substr(2, 9);

export const logSecurityEvent = (
  eventType: SecurityLog['eventType'],
  eventData: Record<string, any>,
  severity: SecurityLog['severity'],
  ipAddress: string = 'N/A'
) => {
  try {
    const logs: SecurityLog[] = JSON.parse(localStorage.getItem(SECURITY_LOG_KEY) || '[]');
    
    const newLog: SecurityLog = {
      id: generateId(),
      eventType,
      eventData,
      severity,
      ipAddress,
      timestamp: new Date().toISOString()
    };

    logs.unshift(newLog); // Add to beginning
    // Keep only last 1000 logs
    if (logs.length > 1000) logs.pop();
    
    localStorage.setItem(SECURITY_LOG_KEY, JSON.stringify(logs));
    console.log(`[SECURITY LOG] ${eventType.toUpperCase()}:`, eventData);
  } catch (e) {
    console.error("Failed to log security event", e);
  }
};

export const logAuditEvent = (
  reportId: string,
  action: AuditLog['action'],
  actor: string,
  details: Record<string, any>
) => {
  try {
    const logs: AuditLog[] = JSON.parse(localStorage.getItem(AUDIT_LOG_KEY) || '[]');
    
    const newLog: AuditLog = {
      id: generateId(),
      reportId,
      action,
      actor,
      actorType: 'admin',
      details,
      timestamp: new Date().toISOString()
    };

    logs.unshift(newLog);
    if (logs.length > 1000) logs.pop();

    localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(logs));
    console.log(`[AUDIT LOG] ${action} on ${reportId} by ${actor}`);
  } catch (e) {
    console.error("Failed to log audit event", e);
  }
};

export const getSecurityLogs = (): SecurityLog[] => {
    try {
        return JSON.parse(localStorage.getItem(SECURITY_LOG_KEY) || '[]');
    } catch { return []; }
};

export const getAuditLogs = (): AuditLog[] => {
    try {
        return JSON.parse(localStorage.getItem(AUDIT_LOG_KEY) || '[]');
    } catch { return []; }
};
