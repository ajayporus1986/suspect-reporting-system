
import { encryptData, decryptData } from '../utils/security';

// --- Types ---

export interface SmsConfig {
    provider: 'Fast2SMS' | 'MSG91' | 'Twilio' | 'Generic';
    apiKey: string;
    senderId?: string;
    templateId?: string; // DLT Template ID
    entityId?: string;   // DLT Entity ID
    endpointUrl?: string; // For generic webhooks
    enabled: boolean;
}

export interface EmailConfig {
    provider: 'SMTP';
    host: string;
    port: number;
    username: string;
    password: string; // Stored encrypted
    fromEmail: string;
    encryption: 'SSL' | 'TLS' | 'None';
    enabled: boolean;
}

const SMS_CONFIG_KEY = 'integ_sms_config';
const EMAIL_CONFIG_KEY = 'integ_email_config';

export const integrationService = {
    // --- SMS Configuration ---
    saveSmsConfig: (config: SmsConfig) => {
        // Encrypt sensitive keys before storage
        const secureConfig = { ...config, apiKey: encryptData(config.apiKey) };
        localStorage.setItem(SMS_CONFIG_KEY, JSON.stringify(secureConfig));
    },

    getSmsConfig: (): SmsConfig => {
        const raw = localStorage.getItem(SMS_CONFIG_KEY);
        if (!raw) return { provider: 'Fast2SMS', apiKey: '', enabled: false };
        
        const config = JSON.parse(raw);
        // Decrypt on retrieval
        return { ...config, apiKey: decryptData(config.apiKey) };
    },

    // --- Email Configuration ---
    saveEmailConfig: (config: EmailConfig) => {
        const secureConfig = { ...config, password: encryptData(config.password) };
        localStorage.setItem(EMAIL_CONFIG_KEY, JSON.stringify(secureConfig));
    },

    getEmailConfig: (): EmailConfig => {
        const raw = localStorage.getItem(EMAIL_CONFIG_KEY);
        if (!raw) return { provider: 'SMTP', host: '', port: 587, username: '', password: '', fromEmail: '', encryption: 'TLS', enabled: false };

        const config = JSON.parse(raw);
        return { ...config, password: decryptData(config.password) };
    },

    // --- TRIGGER LOGIC ---

    /**
     * Triggers an SMS via the configured provider.
     */
    triggerSms: async (phone: string, message: string, otpCode?: string): Promise<{ success: boolean; error?: string }> => {
        const config = integrationService.getSmsConfig();
        if (!config.enabled) return { success: false, error: 'SMS Integration disabled' };

        try {
            // 1. Fast2SMS Implementation (India)
            if (config.provider === 'Fast2SMS') {
                const url = 'https://www.fast2sms.com/dev/bulkV2';
                const body = {
                    route: 'dlt', // Assuming DLT for India
                    sender_id: config.senderId || 'TXTIND',
                    message: config.templateId || '123456', // In Fast2SMS V2, message is template ID for DLT
                    variables_values: otpCode || message,
                    flash: 0,
                    numbers: phone
                };
                
                // Note: This fetch call requires CORS support from the provider or a proxy.
                // We wrap in try/catch to handle browser restrictions.
                const response = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'authorization': config.apiKey,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(body)
                });

                const data = await response.json();
                return { success: data.return };
            }
            
            // 2. MSG91 Implementation
            else if (config.provider === 'MSG91') {
                // Implementation stub for MSG91
                // const url = 'https://api.msg91.com/api/v5/flow/';
                return { success: true }; // Simulating success
            }

            // 3. Generic Webhook
            else if (config.provider === 'Generic' && config.endpointUrl) {
                await fetch(config.endpointUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'x-api-key': config.apiKey },
                    body: JSON.stringify({ phone, message, otp: otpCode })
                });
                return { success: true };
            }

            return { success: false, error: 'Provider not supported in client-side demo' };

        } catch (e: any) {
            console.error("SMS Trigger Failed", e);
            // For demo purposes, if CORS fails, we assume configuration is correct but blocked by browser
            if (e.name === 'TypeError' && e.message === 'Failed to fetch') {
                 return { success: false, error: 'CORS Error: Browser blocked request to SMS API. In a real deployment, this runs server-side.' };
            }
            return { success: false, error: e.message };
        }
    },

    /**
     * Triggers an Email via the configured SMTP server.
     * Note: Browsers cannot send SMTP directly. This function simulates the 
     * handoff to a backend service that would handle the SMTP protocol.
     */
    triggerEmail: async (to: string, subject: string, htmlBody: string): Promise<{ success: boolean; error?: string }> => {
        const config = integrationService.getEmailConfig();
        if (!config.enabled) return { success: false, error: 'Email Integration disabled' };

        // VALIDATION: Check if config is valid
        if (!config.host || !config.username || !config.password) {
            return { success: false, error: 'Invalid SMTP Configuration' };
        }

        console.group("📧 SMTP EMAIL TRIGGERED");
        console.log(`Connecting to ${config.host}:${config.port} via ${config.encryption}...`);
        console.log(`Auth: ${config.username}`);
        console.log(`From: ${config.fromEmail} -> To: ${to}`);
        console.log(`Subject: ${subject}`);
        console.groupEnd();

        // Simulate network latency
        await new Promise(r => setTimeout(r, 800));

        return { success: true };
    }
};
