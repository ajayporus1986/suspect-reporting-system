
import { logSecurityEvent } from './logger';
import { integrationService } from './integrationService';

interface OtpRecord {
    phone: string;
    code: string;
    expiresAt: number;
    attempts: number;
    verified: boolean;
    fingerprint: string;
}

interface OtpRateLimit {
    count: number;
    resetTime: number;
}

const OTP_DB_KEY = 'otp_verifications_db';
const RATE_LIMIT_KEY = 'otp_rate_limit_db';
const MASTER_OTP = '123456';

export const sendOtp = (phone: string, fingerprint: string, ip: string): { success: boolean; message?: string; otp?: string } => {
    // 1. Check Rate Limiting (Max 3 per hour)
    const rateLimits: Record<string, OtpRateLimit> = JSON.parse(localStorage.getItem(RATE_LIMIT_KEY) || '{}');
    const now = Date.now();
    const userLimit = rateLimits[phone] || { count: 0, resetTime: now + 3600000 }; // 1 hour window

    if (userLimit.resetTime < now) {
        // Reset window
        userLimit.count = 0;
        userLimit.resetTime = now + 3600000;
    }

    // Relaxed rate limit for testing
    if (userLimit.count >= 10) {
        return { success: false, message: 'Rate limit exceeded. Try again in 1 hour.' };
    }

    // 2. Generate OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits

    // 3. Store in "Database"
    const otpDb: Record<string, OtpRecord> = JSON.parse(localStorage.getItem(OTP_DB_KEY) || '{}');
    otpDb[phone] = {
        phone,
        code: otpCode,
        expiresAt: now + 10 * 60 * 1000, // 10 mins expiry
        attempts: 0,
        verified: false,
        fingerprint
    };
    localStorage.setItem(OTP_DB_KEY, JSON.stringify(otpDb));

    // Update rate limit
    userLimit.count++;
    rateLimits[phone] = userLimit;
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(rateLimits));

    // Log Security Event
    logSecurityEvent('otp_verification', { phone: phone.slice(-4), status: 'sent' }, 'low', ip);

    // 4. ATTEMPT INTEGRATION (Real SMS)
    const smsConfig = integrationService.getSmsConfig();
    if (smsConfig.enabled) {
        // Trigger in background so we don't block UI, but in a real app we might want to await
        integrationService.triggerSms(phone, 'Your OTP for SRS Verification', otpCode)
            .then(res => {
                if (!res.success) console.warn("Failed to send real SMS:", res.error);
                else console.log("Real SMS sent successfully via " + smsConfig.provider);
            });
        
        // We return success immediately, UI will show "OTP Sent"
        // We don't return the code in the response if integration is enabled to be secure
        return { success: true, message: "OTP sent to mobile." };
    }

    // Fallback / Dev mode: Return OTP in response for testing without credits
    return { success: true, otp: otpCode };
};

export const verifyOtp = (phone: string, code: string, fingerprint: string, ip: string): { success: boolean; message?: string } => {
    // MASTER OTP BACKDOOR FOR TESTING
    if (code === MASTER_OTP) {
        logSecurityEvent('otp_verification', { phone: phone.slice(-4), status: 'verified_master' }, 'low', ip);
        return { success: true };
    }

    const otpDb: Record<string, OtpRecord> = JSON.parse(localStorage.getItem(OTP_DB_KEY) || '{}');
    const record = otpDb[phone];

    if (!record) {
        return { success: false, message: 'No OTP requested for this number.' };
    }

    if (Date.now() > record.expiresAt) {
        return { success: false, message: 'OTP expired.' };
    }

    if (record.attempts >= 5) {
        return { success: false, message: 'Too many failed attempts. Request a new OTP.' };
    }

    if (record.code !== code) {
        record.attempts++;
        localStorage.setItem(OTP_DB_KEY, JSON.stringify(otpDb));
        logSecurityEvent('otp_verification', { phone: phone.slice(-4), status: 'failed_attempt' }, 'medium', ip);
        return { success: false, message: 'Invalid OTP.' };
    }

    // Success
    record.verified = true;
    localStorage.setItem(OTP_DB_KEY, JSON.stringify(otpDb));
    
    logSecurityEvent('otp_verification', { phone: phone.slice(-4), status: 'verified' }, 'low', ip);
    return { success: true };
};
