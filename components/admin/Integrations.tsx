
import React, { useState, useEffect } from 'react';
import { integrationService, SmsConfig, EmailConfig } from '../../services/integrationService';
import { isValidIndianMobile } from '../../utils/security';

const Integrations: React.FC = () => {
    // --- SMS STATE ---
    const [smsConfig, setSmsConfig] = useState<SmsConfig>({
        provider: 'Fast2SMS',
        apiKey: '',
        senderId: '',
        templateId: '',
        enabled: false
    });
    const [smsTestNum, setSmsTestNum] = useState('');
    const [smsStatus, setSmsStatus] = useState('');

    // --- EMAIL STATE ---
    const [emailConfig, setEmailConfig] = useState<EmailConfig>({
        provider: 'SMTP',
        host: 'smtp.example.com',
        port: 587,
        username: '',
        password: '',
        fromEmail: 'alerts@community-watch.org',
        encryption: 'TLS',
        enabled: false
    });
    const [emailTestAddr, setEmailTestAddr] = useState('');
    const [emailStatus, setEmailStatus] = useState('');

    const [showPassword, setShowPassword] = useState(false);

    useEffect(() => {
        // Load configs on mount
        setSmsConfig(integrationService.getSmsConfig());
        setEmailConfig(integrationService.getEmailConfig());
    }, []);

    // --- HANDLERS ---

    const saveSms = () => {
        integrationService.saveSmsConfig(smsConfig);
        setSmsStatus('✅ SMS Configuration Saved Securely.');
        setTimeout(() => setSmsStatus(''), 3000);
    };

    const saveEmail = () => {
        integrationService.saveEmailConfig(emailConfig);
        setEmailStatus('✅ Email Server Details Saved Securely.');
        setTimeout(() => setEmailStatus(''), 3000);
    };

    const testSms = async () => {
        if (!isValidIndianMobile(smsTestNum)) {
            setSmsStatus('⚠️ Invalid Mobile Number');
            return;
        }
        setSmsStatus('⏳ Sending Test OTP...');
        const res = await integrationService.triggerSms(smsTestNum, 'Test OTP from SRS', '123456');
        if (res.success) {
            setSmsStatus(`✅ SMS Sent Successfully to ${smsTestNum}`);
        } else {
            setSmsStatus(`⚠️ SMS Failed: ${res.error || 'Unknown error'}`);
        }
    };

    const testEmail = async () => {
        if (!emailTestAddr.includes('@')) {
            setEmailStatus('⚠️ Invalid Email');
            return;
        }
        setEmailStatus('⏳ Connecting to SMTP Server...');
        const res = await integrationService.triggerEmail(emailTestAddr, 'Test Email - SRS Integration', '<h3>Integration Successful</h3><p>Your SMTP server is correctly configured.</p>');
        if (res.success) {
            setEmailStatus(`✅ Email Handoff Successful for ${emailTestAddr}`);
        } else {
            setEmailStatus(`⚠️ Email Failed: ${res.error}`);
        }
    };

    const inputClass = "w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-brand-500 focus:border-brand-500 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white";
    const labelClass = "block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1 uppercase tracking-wide";

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
                <h2 className="text-lg font-bold text-blue-800 dark:text-blue-300 flex items-center gap-2">
                    <span>🔌</span> API & Server Integrations
                </h2>
                <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                    Configure external gateways to enable real SMS OTP delivery and Email alerts. 
                    Credentials are encrypted using AES-256 before local storage.
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                
                {/* 1. SMS / OTP GATEWAY */}
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md border border-gray-200 dark:border-gray-700">
                    <div className="flex justify-between items-center mb-6 border-b dark:border-gray-700 pb-4">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">📱 SMS Gateway</h3>
                        <div className="flex items-center">
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" className="sr-only peer" checked={smsConfig.enabled} onChange={e => setSmsConfig({...smsConfig, enabled: e.target.checked})} />
                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-brand-300 dark:peer-focus:ring-brand-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-brand-600"></div>
                                <span className="ml-3 text-sm font-medium text-gray-900 dark:text-gray-300">{smsConfig.enabled ? 'Enabled' : 'Disabled'}</span>
                            </label>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className={labelClass}>Provider</label>
                            <select value={smsConfig.provider} onChange={e => setSmsConfig({...smsConfig, provider: e.target.value as any})} className={inputClass}>
                                <option value="Fast2SMS">Fast2SMS (India)</option>
                                <option value="MSG91">MSG91</option>
                                <option value="Generic">Generic Webhook</option>
                            </select>
                        </div>
                        
                        <div>
                            <label className={labelClass}>API Key / Auth Token</label>
                            <div className="relative">
                                <input 
                                    type={showPassword ? "text" : "password"} 
                                    value={smsConfig.apiKey} 
                                    onChange={e => setSmsConfig({...smsConfig, apiKey: e.target.value})} 
                                    className={inputClass} 
                                    placeholder="Paste API Key here" 
                                />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-2 text-gray-500 text-xs">
                                    {showPassword ? 'Hide' : 'Show'}
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className={labelClass}>Sender ID</label>
                                <input value={smsConfig.senderId} onChange={e => setSmsConfig({...smsConfig, senderId: e.target.value})} className={inputClass} placeholder="e.g. TXTIND" />
                            </div>
                            <div>
                                <label className={labelClass}>DLT Template ID</label>
                                <input value={smsConfig.templateId} onChange={e => setSmsConfig({...smsConfig, templateId: e.target.value})} className={inputClass} placeholder="1207..." />
                            </div>
                        </div>

                        {smsConfig.provider === 'Generic' && (
                             <div>
                                <label className={labelClass}>Endpoint URL</label>
                                <input value={smsConfig.endpointUrl} onChange={e => setSmsConfig({...smsConfig, endpointUrl: e.target.value})} className={inputClass} placeholder="https://api.provider.com/send" />
                            </div>
                        )}

                        <div className="pt-4 flex justify-between items-center">
                            <button onClick={saveSms} className="bg-brand-600 text-white px-4 py-2 rounded hover:bg-brand-700 text-sm font-medium shadow">Save Config</button>
                            <div className="flex gap-2">
                                <input value={smsTestNum} onChange={e => setSmsTestNum(e.target.value)} className="w-32 px-2 py-1 border rounded text-sm" placeholder="98765XXXXX" />
                                <button onClick={testSms} className="bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-1 rounded text-sm border border-gray-300 dark:border-gray-600 hover:bg-gray-300">Test</button>
                            </div>
                        </div>
                        {smsStatus && <p className="text-xs font-mono p-2 bg-gray-100 dark:bg-gray-900 rounded mt-2">{smsStatus}</p>}
                    </div>
                </div>

                {/* 2. EMAIL / SMTP GATEWAY */}
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md border border-gray-200 dark:border-gray-700">
                    <div className="flex justify-between items-center mb-6 border-b dark:border-gray-700 pb-4">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">📧 Email Gateway (SMTP)</h3>
                        <div className="flex items-center">
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" className="sr-only peer" checked={emailConfig.enabled} onChange={e => setEmailConfig({...emailConfig, enabled: e.target.checked})} />
                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-brand-300 dark:peer-focus:ring-brand-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-brand-600"></div>
                                <span className="ml-3 text-sm font-medium text-gray-900 dark:text-gray-300">{emailConfig.enabled ? 'Enabled' : 'Disabled'}</span>
                            </label>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className={labelClass}>SMTP Host</label>
                            <input value={emailConfig.host} onChange={e => setEmailConfig({...emailConfig, host: e.target.value})} className={inputClass} placeholder="smtp.office365.com" />
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className={labelClass}>Port</label>
                                <input type="number" value={emailConfig.port} onChange={e => setEmailConfig({...emailConfig, port: parseInt(e.target.value)})} className={inputClass} placeholder="587" />
                            </div>
                            <div>
                                <label className={labelClass}>Encryption</label>
                                <select value={emailConfig.encryption} onChange={e => setEmailConfig({...emailConfig, encryption: e.target.value as any})} className={inputClass}>
                                    <option value="TLS">TLS (STARTTLS)</option>
                                    <option value="SSL">SSL</option>
                                    <option value="None">None</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className={labelClass}>Username / Email</label>
                            <input value={emailConfig.username} onChange={e => setEmailConfig({...emailConfig, username: e.target.value})} className={inputClass} placeholder="notifications@agency.gov.in" />
                        </div>

                         <div>
                            <label className={labelClass}>Password</label>
                             <div className="relative">
                                <input 
                                    type={showPassword ? "text" : "password"} 
                                    value={emailConfig.password} 
                                    onChange={e => setEmailConfig({...emailConfig, password: e.target.value})} 
                                    className={inputClass} 
                                    placeholder="SMTP Password" 
                                />
                            </div>
                        </div>

                         <div>
                            <label className={labelClass}>From Address</label>
                            <input value={emailConfig.fromEmail} onChange={e => setEmailConfig({...emailConfig, fromEmail: e.target.value})} className={inputClass} placeholder="alerts@community-watch.org" />
                        </div>

                         <div className="pt-4 flex justify-between items-center">
                            <button onClick={saveEmail} className="bg-brand-600 text-white px-4 py-2 rounded hover:bg-brand-700 text-sm font-medium shadow">Save Config</button>
                            <div className="flex gap-2">
                                <input value={emailTestAddr} onChange={e => setEmailTestAddr(e.target.value)} className="w-32 px-2 py-1 border rounded text-sm" placeholder="admin@test.com" />
                                <button onClick={testEmail} className="bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white px-3 py-1 rounded text-sm border border-gray-300 dark:border-gray-600 hover:bg-gray-300">Test</button>
                            </div>
                        </div>
                        {emailStatus && <p className="text-xs font-mono p-2 bg-gray-100 dark:bg-gray-900 rounded mt-2">{emailStatus}</p>}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Integrations;
