
import { ReportingRecipient, ReportDeliveryLog, ReportFrequency, ReportData } from '../types';
import { generateId } from './logger'; // Reuse ID generator
import { INDIAN_STATES } from '../constants';
import { integrationService } from './integrationService';

const RECIPIENTS_DB_KEY = 'reporting_recipients_db';
const DELIVERY_LOG_DB_KEY = 'reporting_delivery_log_db';

// --- SQL SCHEMA SPECIFICATION (DOCUMENTATION) ---
export const SQL_SCHEMA_DOCS = `
/* 1. RECIPIENTS TABLE */
CREATE TABLE reporting_recipients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(254) NOT NULL,
  state_name VARCHAR(100) NOT NULL,
  person_or_department VARCHAR(150) NOT NULL,
  frequency ENUM('daily','weekly','monthly','quarterly','realtime') NOT NULL,
  active TINYINT DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

/* 2. DELIVERY LOGS TABLE */
CREATE TABLE report_delivery_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recipient_id INT NOT NULL,
  frequency ENUM('daily','weekly','monthly','quarterly','realtime'),
  status ENUM('sent','failed') NOT NULL,
  message_id VARCHAR(255),
  attempted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (recipient_id) REFERENCES reporting_recipients(id)
);

/* INDEXES */
CREATE INDEX idx_reporting_frequency ON reporting_recipients(frequency);
CREATE INDEX idx_reporting_state ON reporting_recipients(state_name);
`;

// --- EMAIL TEMPLATES (HTML) ---
const getEmailTemplate = (frequency: ReportFrequency, data: any): { subject: string, body: string } => {
    const styles = `font-family: Arial, sans-serif; line-height: 1.6; color: #333;`;
    const headerStyle = `background-color: #0284c7; color: white; padding: 15px; text-align: center;`;
    const tableStyle = `width: 100%; border-collapse: collapse; margin-top: 10px;`;
    const tdStyle = `border: 1px solid #ddd; padding: 8px; text-align: left;`;

    if (frequency === 'realtime') {
        const r = data.report as ReportData;
        const subject = `ALERT: Critical Intelligence Keywords in ${r.location.city}`;
        const body = `
        <div style="${styles}">
            <div style="${headerStyle}">
                <h2>⚠️ CRITICAL ALERT: Dangerous Keyword Detected</h2>
            </div>
            <div style="padding: 20px;">
                <p><strong>Urgent:</strong> A new report has triggered a real-time alert based on critical keywords.</p>
                <table style="${tableStyle}">
                    <tr><th style="${tdStyle}">Case ID</th><td style="${tdStyle}">${r.caseId}</td></tr>
                    <tr><th style="${tdStyle}">Priority</th><td style="${tdStyle} color: red;">${r.priority}</td></tr>
                    <tr><th style="${tdStyle}">Keywords</th><td style="${tdStyle}"><strong>${data.matchedKeywords.join(', ')}</strong></td></tr>
                    <tr><th style="${tdStyle}">Location</th><td style="${tdStyle}">${r.location.manualAddress}, ${r.location.city}, ${r.location.state}</td></tr>
                    <tr><th style="${tdStyle}">Description</th><td style="${tdStyle}">${r.incident.fullDescription}</td></tr>
                </table>
                <br/>
                <a href="${window.location.origin}?hash=${r.reportHash}" style="background: #dc2626; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">View Full Report & Evidence</a>
            </div>
        </div>`;
        return { subject, body };
    }

    // Scheduled Reports Template
    const subject = `${frequency.toUpperCase()} Intelligence Summary - ${data.state}`;
    const body = `
    <div style="${styles}">
        <div style="${headerStyle}">
            <h2>📊 ${frequency.toUpperCase()} INTELLIGENCE SUMMARY</h2>
        </div>
        <div style="padding: 20px;">
            <p>Report Period: ${data.startDate} to ${data.endDate}</p>
            <p>State Scope: <strong>${data.state}</strong></p>
            
            <h3>Statistics</h3>
            <table style="${tableStyle}">
                <tr><th style="${tdStyle}">Total Reports</th><td style="${tdStyle}">${data.totalReports}</td></tr>
                <tr><th style="${tdStyle}">Critical Priority</th><td style="${tdStyle} color: red;">${data.criticalCount}</td></tr>
                <tr><th style="${tdStyle}">Pending Review</th><td style="${tdStyle}">${data.pendingCount}</td></tr>
                <tr><th style="${tdStyle}">Verified</th><td style="${tdStyle}">${data.verifiedCount}</td></tr>
            </table>

            <h3>Top Locations</h3>
            <ul>${data.topLocations.map((l: string) => `<li>${l}</li>`).join('')}</ul>
            
            <br/>
            <a href="${window.location.origin}" style="background: #0284c7; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Access Dashboard</a>
        </div>
    </div>`;
    return { subject, body };
};

// --- BACKEND SIMULATION SERVICE ---

const getRecipientsDb = (): ReportingRecipient[] => {
    try {
        return JSON.parse(localStorage.getItem(RECIPIENTS_DB_KEY) || '[]');
    } catch { return []; }
};

const saveRecipientsDb = (data: ReportingRecipient[]) => {
    localStorage.setItem(RECIPIENTS_DB_KEY, JSON.stringify(data));
};

const getDeliveryLogsDb = (): ReportDeliveryLog[] => {
    try {
        return JSON.parse(localStorage.getItem(DELIVERY_LOG_DB_KEY) || '[]');
    } catch { return []; }
};

const logDelivery = (recipient: ReportingRecipient, status: 'sent' | 'failed', details: string) => {
    const logs = getDeliveryLogsDb();
    const newLog: ReportDeliveryLog = {
        id: generateId(),
        recipientId: recipient.id,
        recipientEmail: recipient.email,
        frequency: recipient.frequency,
        status,
        messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2,5)}`,
        attemptedAt: new Date().toISOString(),
        details
    };
    logs.unshift(newLog);
    if (logs.length > 500) logs.pop(); // Limit log size
    localStorage.setItem(DELIVERY_LOG_DB_KEY, JSON.stringify(logs));
};

export const reportingService = {
    // --- CRUD Operations ---
    getAllRecipients: (): ReportingRecipient[] => {
        return getRecipientsDb();
    },

    addRecipient: (recipient: Omit<ReportingRecipient, 'id' | 'createdAt' | 'updatedAt'>) => {
        const db = getRecipientsDb();
        if (db.find(r => r.email === recipient.email)) {
            throw new Error("Email already registered.");
        }
        const newR: ReportingRecipient = {
            ...recipient,
            id: generateId(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        db.push(newR);
        saveRecipientsDb(db);
        return newR;
    },

    updateRecipient: (id: string, updates: Partial<ReportingRecipient>) => {
        const db = getRecipientsDb();
        const idx = db.findIndex(r => r.id === id);
        if (idx === -1) throw new Error("Recipient not found.");
        
        db[idx] = { ...db[idx], ...updates, updatedAt: new Date().toISOString() };
        saveRecipientsDb(db);
    },

    deleteRecipient: (id: string) => {
        const db = getRecipientsDb();
        const filtered = db.filter(r => r.id !== id);
        saveRecipientsDb(filtered);
    },

    getLogs: (): ReportDeliveryLog[] => {
        return getDeliveryLogsDb();
    },

    // --- REAL-TIME ALERTS TRIGGER ---
    checkAndSendRealtimeAlerts: async (report: ReportData) => {
        // 1. Check for critical keywords (Defined in reportData)
        // In a real app, we'd re-scan report text. Here we check if priority is HIGH due to keywords.
        if (report.priority !== 'HIGH') return;

        // Extract keywords that caused high priority (simulated logic based on constants)
        // In ReportForm, we used CRITICAL_KEYWORDS
        const criticalKeywords = ["shooter", "murder", "hostage", "kidnap", "bomb", "terrorist", "explosive", "gun", "weapon", "attack"];
        const text = (report.incident.fullDescription + " " + report.incident.sequenceOfEvents).toLowerCase();
        const matches = criticalKeywords.filter(kw => text.includes(kw));

        if (matches.length === 0) return;

        // 2. Find Recipients
        const recipients = getRecipientsDb().filter(r => 
            r.active && 
            r.frequency === 'realtime' && 
            (r.stateName === 'All' || r.stateName === report.location.state)
        );

        console.log(`[Realtime Alert] Found ${recipients.length} recipients for keywords: ${matches.join(',')}`);

        // 3. Send Alerts (Simulated or Integrated)
        for (const recipient of recipients) {
            const emailContent = getEmailTemplate('realtime', { report, matchedKeywords: matches });
            
            let details = `Subject: ${emailContent.subject}`;
            let status: 'sent' | 'failed' = 'sent';

            // Attempt Integration
            if (integrationService.getEmailConfig().enabled) {
                const res = await integrationService.triggerEmail(recipient.email, emailContent.subject, emailContent.body);
                if (!res.success) {
                    status = 'failed';
                    details += ` [SMTP Error: ${res.error}]`;
                }
            } else {
                // Simulate Network Delay
                await new Promise(r => setTimeout(r, 100));
                details += ` [Simulated]`;
            }
            
            // Log Delivery
            logDelivery(recipient, status, details);
            if (status === 'sent') console.log(`[EMAIL SENT] To: ${recipient.email} | Trigger: Realtime Alert`);
        }
    },

    // --- SCHEDULER SIMULATION ---
    runScheduledReport: async (frequency: ReportFrequency, reports: ReportData[]) => {
        if (frequency === 'realtime') return;

        const recipients = getRecipientsDb().filter(r => r.active && r.frequency === frequency);
        if (recipients.length === 0) return;

        console.log(`[Scheduler] Running ${frequency} reports for ${recipients.length} recipients...`);

        // Time Windows
        const now = new Date();
        let startDate = new Date();
        if (frequency === 'daily') startDate.setDate(now.getDate() - 1);
        if (frequency === 'weekly') startDate.setDate(now.getDate() - 7);
        if (frequency === 'monthly') startDate.setMonth(now.getMonth() - 1);
        if (frequency === 'quarterly') startDate.setMonth(now.getMonth() - 3);

        for (const recipient of recipients) {
            // 1. Filter Data for Recipient
            const scopeReports = reports.filter(r => {
                const rDate = new Date(r.submissionTimestamp);
                const dateMatch = rDate >= startDate && rDate <= now;
                const stateMatch = recipient.stateName === 'All' || r.location.state === recipient.stateName;
                return dateMatch && stateMatch;
            });

            // 2. Generate Stats
            const stats = {
                startDate: startDate.toLocaleDateString(),
                endDate: now.toLocaleDateString(),
                state: recipient.stateName,
                totalReports: scopeReports.length,
                criticalCount: scopeReports.filter(r => r.priority === 'HIGH').length,
                pendingCount: scopeReports.filter(r => r.reportStatus === 'Pending').length,
                verifiedCount: scopeReports.filter(r => r.reportStatus === 'Verified').length,
                topLocations: Array.from(new Set(scopeReports.map(r => r.location.city))).slice(0, 5)
            };

            // 3. Generate Email
            const emailContent = getEmailTemplate(frequency, stats);
            
            let details = `Subject: ${emailContent.subject}`;
            let status: 'sent' | 'failed' = 'sent';

            // 4. Send (Simulated or Integrated)
            if (integrationService.getEmailConfig().enabled) {
                const res = await integrationService.triggerEmail(recipient.email, emailContent.subject, emailContent.body);
                 if (!res.success) {
                    status = 'failed';
                    details += ` [SMTP Error: ${res.error}]`;
                }
            } else {
                await new Promise(r => setTimeout(r, 50));
                details += ` [Simulated]`;
            }

            logDelivery(recipient, status, details);
            if (status === 'sent') console.log(`[EMAIL SENT] To: ${recipient.email} | Trigger: Scheduled ${frequency}`);
        }
    }
};
