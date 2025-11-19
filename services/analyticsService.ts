
import { ReportData, AuditLog, SecurityLog } from '../types';
import { getSecurityLogs, getAuditLogs } from './logger';
import { HIGH_RISK_PINCODES } from '../constants';

// Helper to get funnel data from storage
const getFunnelData = () => {
    try {
        const data = localStorage.getItem('analytics_funnel_stats');
        return data ? JSON.parse(data) : { step1: 0, step2: 0, step3: 0, step4: 0, submitted: 0 };
    } catch {
        return { step1: 0, step2: 0, step3: 0, step4: 0, submitted: 0 };
    }
};

export const trackFunnelStep = (step: number) => {
    const current = getFunnelData();
    const key = step === 5 ? 'submitted' : `step${step}`;
    // @ts-ignore
    current[key] = (current[key] || 0) + 1;
    localStorage.setItem('analytics_funnel_stats', JSON.stringify(current));
};

export const calculateKPIs = (reports: ReportData[], startDate: Date | null, endDate: Date | null, selectedState: string) => {
    // 1. Filter Data
    const filtered = reports.filter(r => {
        const rDate = new Date(r.submissionTimestamp);
        const dateMatch = (!startDate || rDate >= startDate) && (!endDate || rDate <= endDate);
        const stateMatch = selectedState === 'All' || r.location.state === selectedState;
        return dateMatch && stateMatch;
    });

    const securityLogs = getSecurityLogs();
    const auditLogs = getAuditLogs();
    const funnelData = getFunnelData();

    // --- DASHBOARD A: THREAT INTELLIGENCE (Rule-Based / No ML) ---
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const last24hReports = filtered.filter(r => new Date(r.submissionTimestamp) >= oneDayAgo);
    const criticalLast24h = last24hReports.filter(r => r.priority === 'HIGH').length;

    // Keyword Analysis (Deterministic)
    const criticalByKeyword: Record<string, number> = { 'Weapons': 0, 'Border/Zone': 0, 'Suspicious': 0, 'Criminal': 0 };
    last24hReports.forEach(r => {
        const text = (r.incident.fullDescription + " " + r.incident.sequenceOfEvents).toLowerCase();
        if(text.includes('gun') || text.includes('bomb') || text.includes('weapon') || text.includes('explosive')) criticalByKeyword['Weapons']++;
        if(text.includes('border') || text.includes('fence') || text.includes('crossing') || text.includes('checkpoint')) criticalByKeyword['Border/Zone']++;
        if(text.includes('loitering') || text.includes('watching') || text.includes('recce') || text.includes('camera')) criticalByKeyword['Suspicious']++;
        if(text.includes('smuggle') || text.includes('trafficking') || text.includes('illegal') || text.includes('agent')) criticalByKeyword['Criminal']++;
    });

    // Daily Trend (Last 7 Days)
    const dailyTrend = Array(7).fill(0);
    filtered.forEach(r => {
        const d = new Date(r.submissionTimestamp);
        if (d >= sevenDaysAgo) {
            const dayIndex = 6 - Math.floor((now.getTime() - d.getTime()) / (24 * 60 * 60 * 1000));
            if(dayIndex >= 0 && dayIndex < 7) dailyTrend[dayIndex]++;
        }
    });

    // Hotspot Spike Detector (Rule: >3 reports in 24h AND > 2x 7-day avg)
    const pincodeCounts24h: Record<string, number> = {};
    last24hReports.forEach(r => { pincodeCounts24h[r.location.pincode] = (pincodeCounts24h[r.location.pincode] || 0) + 1; });
    
    const pincodeCounts7d: Record<string, number> = {};
    filtered.filter(r => new Date(r.submissionTimestamp) >= sevenDaysAgo).forEach(r => {
        pincodeCounts7d[r.location.pincode] = (pincodeCounts7d[r.location.pincode] || 0) + 1;
    });

    const hotspotSpikes = Object.keys(pincodeCounts24h).map(pin => {
        const count24 = pincodeCounts24h[pin];
        const count7d = pincodeCounts7d[pin] || 0;
        const avg7d = count7d / 7;
        
        // Spike Rule: Significant activity (>3) and exceeding baseline (>2x avg)
        if (count24 >= 3 && count24 >= (avg7d * 2)) {
            return { pincode: pin, count24h: count24, avg7d: avg7d.toFixed(1) };
        }
        return null;
    }).filter(Boolean) as { pincode: string, count24h: number, avg7d: string }[];

    // Repeat Patterns (Deterministic Grouping)
    const deviceMap: Record<string, number> = {};
    filtered.forEach(r => deviceMap[r.reporter.deviceFingerprint] = (deviceMap[r.reporter.deviceFingerprint] || 0) + 1);
    const repeatDevices = Object.entries(deviceMap).filter(([_, c]) => c > 2).length;

    // Border Zone Activity (Static List Check)
    const borderReports = filtered.filter(r => HIGH_RISK_PINCODES.includes(r.location.pincode));

    // --- DASHBOARD B: OPERATIONS ---
    // Lifecycle Calculations from Audit Logs
    let submitToView = 0, viewToAction = 0, actionToClose = 0;
    let counts = { s2v: 0, v2a: 0, a2c: 0 };
    let slaBreaches = 0;

    filtered.forEach(r => {
        const rLogs = auditLogs.filter(l => l.reportId === r.caseId).sort((a,b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
        const subTime = new Date(r.submissionTimestamp).getTime();
        
        const viewLog = rLogs.find(l => l.action === 'report_viewed');
        const actionLog = rLogs.find(l => l.action === 'status_updated' && l.details.newStatus !== 'Closed');
        const closeLog = rLogs.find(l => l.action === 'status_updated' && l.details.newStatus === 'Closed');

        // Metric: Submit -> View
        if (viewLog) {
            submitToView += (new Date(viewLog.timestamp).getTime() - subTime);
            counts.s2v++;
        } else if (r.priority === 'HIGH' && (now.getTime() - subTime) > 60 * 60 * 1000) {
            // Rule: Critical Report not viewed in 60 mins = Breach
            slaBreaches++;
        }

        // Metric: View -> Action
        if (viewLog && actionLog) {
            viewToAction += (new Date(actionLog.timestamp).getTime() - new Date(viewLog.timestamp).getTime());
            counts.v2a++;
        }
        
        // Metric: Action -> Close
        if (actionLog && closeLog) {
            actionToClose += (new Date(closeLog.timestamp).getTime() - new Date(actionLog.timestamp).getTime());
            counts.a2c++;
        }
    });

    const statusCounts = {
        pending: filtered.filter(r => r.reportStatus === 'Pending').length,
        review: filtered.filter(r => r.reportStatus === 'Under Review').length,
        verified: filtered.filter(r => r.reportStatus === 'Verified').length,
        falseAlarm: filtered.filter(r => r.reportStatus === 'False Alarm').length,
        closed: filtered.filter(r => r.reportStatus === 'Closed').length,
    };

    // --- DASHBOARD C: ABUSE & SPAM (Security Intelligence) ---
    // Suspicious Device: > 5 reports from single device in filtered period
    const suspiciousDevices = Object.values(deviceMap).filter(c => c > 5).length;
    
    const otpFailures = securityLogs.filter(l => l.eventType === 'otp_verification' && l.eventData.status === 'failed_attempt').length;
    const otpTotal = securityLogs.filter(l => l.eventType === 'otp_verification').length;
    
    // Anonymous Abuse Rule: Tier 3 User + Short Text (<50 chars) + No Photos
    const anonAbuse = filtered.filter(r => 
        r.reporter.tier === 'Tier 3' && 
        r.incident.fullDescription.length < 50 && 
        r.evidencePhotos.length === 0
    ).length;

    // --- DASHBOARD D: DATA QUALITY ---
    const totalReports = filtered.length || 1;
    const completeness = {
        locPhoto: (filtered.filter(r => r.location.landmarkPhoto).length / totalReports) * 100,
        suspectPhoto: (filtered.filter(r => r.evidencePhotos.length > 0).length / totalReports) * 100,
        audio: (filtered.filter(r => r.incident.audioEvidence || r.incident.environmentalAudio).length / totalReports) * 100,
        validGps: (filtered.filter(r => r.location.autoGps).length / totalReports) * 100
    };

    const avgTextLength = Math.round(filtered.reduce((acc, r) => acc + r.incident.fullDescription.length, 0) / totalReports);
    const lowInfoCount = filtered.filter(r => r.incident.fullDescription.length < 50).length;
    
    // --- DASHBOARD E: SYSTEM HEALTH ---
    const pwaOffline = filtered.filter(r => r.reporter.browserMetadata?.networkInfo?.effectiveType === '4g').length; // Mock check for good connections vs others
    const securityAlerts = securityLogs.filter(l => l.severity === 'high' || l.severity === 'critical').length;

    // Funnel Calc for Drop-offs
    const dropOffs = {
        step1to2: ((funnelData.step1 - funnelData.step2) / (funnelData.step1 || 1) * 100).toFixed(1),
        step2to3: ((funnelData.step2 - funnelData.step3) / (funnelData.step2 || 1) * 100).toFixed(1),
        step3to4: ((funnelData.step3 - funnelData.step4) / (funnelData.step3 || 1) * 100).toFixed(1),
        step4toSubmit: ((funnelData.step4 - funnelData.submitted) / (funnelData.step4 || 1) * 100).toFixed(1)
    };

    return {
        overview: {
            total: totalReports,
            critical: filtered.filter(r => r.priority === 'HIGH').length,
            pending: statusCounts.pending,
            verified: statusCounts.verified
        },
        threat: {
            criticalLast24h,
            criticalByKeyword,
            dailyTrend,
            hotspotSpikes,
            repeatDevices,
            borderZoneStats: {
                total: borderReports.length,
                critical: borderReports.filter(r => r.priority === 'HIGH').length
            }
        },
        operations: {
            lifecycle: {
                submissionToView: counts.s2v ? Math.round(submitToView / counts.s2v / 60000) : 0,
                viewToAction: counts.v2a ? Math.round(viewToAction / counts.v2a / 60000) : 0,
                actionToClose: counts.a2c ? Math.round(actionToClose / counts.a2c / 60000) : 0
            },
            statusDistribution: statusCounts,
            slaBreaches,
            adminPerformance: { avgResponseTime: counts.s2v ? Math.round(submitToView / counts.s2v / 60000) : 0 }
        },
        abuse: {
            suspiciousDevices,
            otpFailureRate: otpTotal ? ((otpFailures / otpTotal) * 100).toFixed(1) : 0,
            anonymousAbuse: anonAbuse,
            otpTotal,
            otpFailures
        },
        quality: {
            completeness,
            textQuality: { avgLength: avgTextLength, lowInfoCount },
            gpsValidity: { valid: completeness.validGps, mismatch: 0 }
        },
        system: {
            pwaOffline,
            otpSuccessRate: otpTotal ? (((otpTotal - otpFailures) / otpTotal) * 100).toFixed(1) : 0,
            securityAlerts
        },
        funnel: {
            raw: funnelData,
            dropOffs
        }
    };
};
