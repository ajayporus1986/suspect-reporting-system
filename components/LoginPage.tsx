
import React, { useState, useEffect } from 'react';
import { userService } from '../services/userService';
import { useLanguage } from '../contexts/LanguageContext';
import { SystemUser } from '../types';

interface LoginPageProps {
    onLoginSuccess: (user: SystemUser) => void;
    onBack: () => void;
}

type LoginView = 'login' | 'forgot_password' | 'reset_otp' | 'force_change_password' | 'mfa_challenge' | 'accept_invite' | 'magic_link_sent' | 'sso_simulation';

const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onBack }) => {
    const { t } = useLanguage();
    const [view, setView] = useState<LoginView>('login');
    
    // Login State
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [pendingUser, setPendingUser] = useState<SystemUser | null>(null);
    
    // MFA State
    const [mfaCode, setMfaCode] = useState('');
    const [isWebAuthnScanning, setIsWebAuthnScanning] = useState(false);

    // SSO State
    const [ssoProvider, setSsoProvider] = useState<'Google' | 'Microsoft' | null>(null);
    const [ssoEmail, setSsoEmail] = useState('');

    // Invite/Magic State
    const [inviteToken, setInviteToken] = useState('');
    const [inviteDetails, setInviteDetails] = useState<any>(null);
    const [magicLinkUrl, setMagicLinkUrl] = useState('');

    // Registration State
    const [regName, setRegName] = useState('');
    const [regPhone, setRegPhone] = useState('');
    const [regAddress, setRegAddress] = useState('');
    const [regPassword, setRegPassword] = useState('');
    const [regConfirmPassword, setRegConfirmPassword] = useState('');

    // Reset/Forgot State
    const [resetIdentifier, setResetIdentifier] = useState('');
    const [otp, setOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [tempOtp, setTempOtp] = useState('');
    
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    // Common Input Class - Forces White Background and Black Text
    const inputClass = "appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-brand-500 focus:border-brand-500 sm:text-sm bg-white text-gray-900 placeholder-gray-500";

    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        
        // Check for Invite
        const token = urlParams.get('invite');
        if (token) {
            const invite = userService.getInvite(token);
            if (invite) {
                setInviteToken(token);
                setInviteDetails(invite);
                setView('accept_invite');
                window.history.replaceState({}, document.title, window.location.pathname);
            } else {
                setError("Invite link is invalid or expired.");
            }
        }

        // Check for Magic Link
        const magicToken = urlParams.get('magic');
        if (magicToken) {
            const res = userService.verifyMagicLink(magicToken);
            if (res.success && res.user) {
                handleAuthSuccess(res.user, res.mustChangePassword);
                window.history.replaceState({}, document.title, window.location.pathname);
            } else {
                setError(res.message || "Magic link failed.");
                window.history.replaceState({}, document.title, window.location.pathname);
            }
        }
    }, []);

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        
        const result = userService.authenticate(username, password);
        
        if (result.success) {
            if (result.requiresMfa && result.user) {
                setPendingUser(result.user);
                setView('mfa_challenge');
            } else if (result.user) {
                handleAuthSuccess(result.user, result.mustChangePassword);
            }
        } else {
            setError(result.error || 'Authentication failed');
        }
    };

    const handleMfaVerify = (e: React.FormEvent) => {
        e.preventDefault();
        if (!pendingUser) return;
        const result = userService.verifyMfaLogin(pendingUser.username, mfaCode);
        if (result.success && result.user) {
             handleAuthSuccess(result.user, result.mustChangePassword);
        } else {
            setError(result.error || "Invalid code");
        }
    };

    const handleWebAuthnLogin = () => {
        if(!pendingUser) return;
        setIsWebAuthnScanning(true);
        setTimeout(() => {
            setIsWebAuthnScanning(false);
            if (pendingUser.webAuthnRegistered) {
                const result = userService.verifyMfaLogin(pendingUser.username, 'WEBAUTHN_SUCCESS_TOKEN');
                if(result.success && result.user) {
                    handleAuthSuccess(result.user, result.mustChangePassword);
                }
            } else {
                setError("No security key registered for this account.");
            }
        }, 1500);
    };

    const handleAuthSuccess = (user: SystemUser, mustChange: boolean | undefined) => {
         if (mustChange) {
            setMessage('Security Alert: You must change your password to continue.');
            setView('force_change_password');
            setUsername(user.username); 
        } else {
            onLoginSuccess(user);
        }
    };

    const handleAcceptInvite = (e: React.FormEvent) => {
        e.preventDefault();
        if (regPassword !== regConfirmPassword) {
            setError("Passwords do not match");
            return;
        }
        try {
            const newUser = userService.acceptInvite(inviteToken, username, regPassword, regName, regPhone, regAddress);
            setMessage("Account created successfully! Please login.");
            setView('login');
            setPassword('');
        } catch (err: any) {
            setError(err.message);
        }
    };

    const handleMagicLinkRequest = (e: React.FormEvent) => {
        e.preventDefault();
        const result = userService.sendMagicLink(resetIdentifier);
        if (result.success && result.link) {
            setMagicLinkUrl(result.link);
            setView('magic_link_sent');
        } else {
            setError(result.message || "Failed to send link.");
        }
    };

    const handleForgotPassword = (e: React.FormEvent) => {
        e.preventDefault();
        const result = userService.generateResetOtp(resetIdentifier);
        if (result.success) {
            setTempOtp(result.otp!);
            setMessage(`[SIMULATED SMS] OTP sent to ${result.phone?.slice(-4)}: ${result.otp}`);
            setView('reset_otp');
        } else {
            setError('User not found');
        }
    };

    const handleVerifyAndReset = (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }
        if (otp !== tempOtp) {
            setError('Invalid OTP');
            return;
        }
        
        const result = userService.changePassword(resetIdentifier, newPassword);
        if (result.success) {
            setMessage('Password reset successful. Please login.');
            setView('login');
            setPassword('');
            setError('');
        } else {
            setError(result.message || 'Error resetting password');
        }
    };

    const handleForceChange = (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        const result = userService.changePassword(username, newPassword);
        if (result.success) {
             const auth = userService.authenticate(username, newPassword);
             if (auth.success && auth.user) {
                 onLoginSuccess(auth.user);
             }
        } else {
            setError(result.message || "Failed to update password");
        }
    };
    
    const startSso = (provider: 'Google' | 'Microsoft') => {
        setSsoProvider(provider);
        setView('sso_simulation');
        setError('');
    };

    const completeSso = (e: React.FormEvent) => {
        e.preventDefault();
        const res = userService.ssoLogin(ssoEmail, ssoProvider!);
        if (res.success && res.user) {
            onLoginSuccess(res.user);
        } else {
            setError(res.message || "SSO Verification Failed");
        }
    };

    return (
        <div className="min-h-[70vh] flex items-center justify-center">
            <div className="bg-white dark:bg-gray-800 p-10 rounded-lg shadow-xl max-w-md w-full border border-gray-100 dark:border-gray-700">
                <h2 className="text-3xl font-normal text-center text-gray-800 dark:text-gray-200 mb-2">{t('systemLogin')}</h2>
                <p className="text-center text-gray-500 dark:text-gray-400 mb-8 text-sm">Authorized Personnel Only</p>
                
                {/* View: Login */}
                {view === 'login' && (
                    <>
                        {message && <p className="mb-4 text-green-600 text-sm text-center bg-green-50 p-2 rounded">{message}</p>}

                        <form onSubmit={handleLogin} className="space-y-5">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Username</label>
                                <input
                                    type="text"
                                    required
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Password</label>
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                            <div className="flex justify-between items-center">
                                <button type="button" onClick={() => setView('forgot_password')} className="text-xs text-brand-600 hover:underline">Forgot Password?</button>
                                <button type="button" onClick={() => setView('forgot_password')} className="text-xs text-brand-600 hover:underline">Sign in with Magic Link</button>
                            </div>
                            {error && <p className="text-sm text-orange-600 text-center bg-orange-50 dark:bg-orange-900/20 p-2 rounded">{error}</p>}
                            <button type="submit" className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700">
                                {t('loginBtn')}
                            </button>
                        </form>
                        
                        <div className="mt-6">
                            <div className="relative">
                                <div className="absolute inset-0 flex items-center">
                                    <div className="w-full border-t border-gray-300 dark:border-gray-600"></div>
                                </div>
                                <div className="relative flex justify-center text-sm">
                                    <span className="px-2 bg-white dark:bg-gray-800 text-gray-500">Admin SSO</span>
                                </div>
                            </div>
                            <div className="mt-6 grid grid-cols-2 gap-3">
                                <button onClick={() => startSso('Google')} className="w-full inline-flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-500 hover:bg-gray-50">
                                    Google
                                </button>
                                <button onClick={() => startSso('Microsoft')} className="w-full inline-flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-500 hover:bg-gray-50">
                                    Microsoft
                                </button>
                            </div>
                        </div>
                    </>
                )}

                {/* View: SSO Simulation */}
                {view === 'sso_simulation' && (
                     <div className="space-y-6">
                         <div className="text-center">
                             <div className="mx-auto h-12 w-12 bg-gray-100 rounded-full flex items-center justify-center text-2xl mb-4">
                                {ssoProvider === 'Google' ? 'G' : 'M'}
                             </div>
                             <h3 className="text-lg font-bold text-gray-900 dark:text-white">Sign in with {ssoProvider}</h3>
                             <p className="text-xs text-gray-500 mt-1">Simulating Identity Provider Redirect...</p>
                         </div>
                         
                         <form onSubmit={completeSso} className="space-y-4">
                             <div>
                                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Enter Account Email</label>
                                 <input 
                                    type="email" 
                                    required 
                                    value={ssoEmail} 
                                    onChange={e => setSsoEmail(e.target.value)}
                                    className={inputClass} 
                                    placeholder="name@community-watch.org"
                                 />
                                 <p className="text-xs text-gray-500 mt-1">Test with: admin@community-watch.org</p>
                             </div>
                             
                             {error && <p className="text-sm text-orange-600 bg-orange-50 p-2 rounded border border-orange-100">{error}</p>}
                             
                             <button type="submit" className="w-full py-2 bg-blue-600 text-white rounded font-medium hover:bg-blue-700">
                                 Continue to Application
                             </button>
                         </form>
                         
                         <button onClick={() => setView('login')} className="w-full text-sm text-gray-500 hover:text-gray-700">Cancel</button>
                     </div>
                )}

                {/* View: MFA Challenge */}
                {view === 'mfa_challenge' && (
                     <div className="space-y-5">
                         <div className="text-center mb-4">
                             <span className="text-4xl">🔐</span>
                             <h3 className="text-lg font-bold mt-2">Security Check</h3>
                             <p className="text-sm text-gray-500">Enter OTP or use Security Key</p>
                         </div>

                         <form onSubmit={handleMfaVerify}>
                             <div className="mb-4">
                                 <label className="block text-xs text-gray-500 mb-1 uppercase">TOTP / Backup Code</label>
                                 <input
                                     type="text"
                                     required
                                     value={mfaCode}
                                     onChange={(e) => setMfaCode(e.target.value)}
                                     className="appearance-none block w-full px-3 py-3 border border-gray-300 rounded-md shadow-sm text-center text-xl tracking-widest font-mono bg-white text-gray-900"
                                     placeholder="Enter code"
                                 />
                             </div>
                             <button type="submit" className="w-full py-2 bg-brand-600 text-white rounded-md font-bold">Verify Code</button>
                         </form>

                         <div className="relative flex py-2 items-center">
                            <div className="flex-grow border-t border-gray-300"></div>
                            <span className="flex-shrink mx-4 text-gray-400 text-xs">OR</span>
                            <div className="flex-grow border-t border-gray-300"></div>
                         </div>

                         <button 
                            type="button" 
                            onClick={handleWebAuthnLogin}
                            disabled={isWebAuthnScanning}
                            className={`w-full py-3 border-2 border-gray-300 rounded-md flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors bg-white text-gray-900 ${isWebAuthnScanning ? 'bg-blue-50 border-blue-400' : ''}`}
                         >
                             {isWebAuthnScanning ? (
                                 <span className="text-blue-600 font-bold animate-pulse">Touch Security Key...</span>
                             ) : (
                                 <>
                                    <span className="text-lg">🔑</span>
                                    <span className="font-bold text-gray-700">Use Passkey / Security Key</span>
                                 </>
                             )}
                         </button>
                         
                         {error && <p className="text-sm text-orange-600 text-center mt-2">{error}</p>}
                         <button type="button" onClick={() => setView('login')} className="w-full text-sm text-gray-500 mt-4">Back to Login</button>
                     </div>
                )}

                {/* View: Accept Invite */}
                {view === 'accept_invite' && inviteDetails && (
                    <form onSubmit={handleAcceptInvite} className="space-y-4">
                        <h3 className="text-xl font-bold text-center text-gray-900 dark:text-white">Setup Account</h3>
                        <div className="bg-blue-50 p-3 rounded text-sm text-blue-800 mb-4">
                            Invite for: <span className="font-bold">{inviteDetails.email}</span><br/>
                            Role: {inviteDetails.role}
                        </div>
                        
                        <div><label className="block text-xs mb-1 text-gray-700 dark:text-gray-300">Choose Username</label><input required value={username} onChange={e => setUsername(e.target.value)} className={inputClass} /></div>
                        <div><label className="block text-xs mb-1 text-gray-700 dark:text-gray-300">Full Name</label><input required value={regName} onChange={e => setRegName(e.target.value)} className={inputClass} /></div>
                        <div><label className="block text-xs mb-1 text-gray-700 dark:text-gray-300">Mobile Number</label><input required value={regPhone} onChange={e => setRegPhone(e.target.value)} className={inputClass} /></div>
                        <div><label className="block text-xs mb-1 text-gray-700 dark:text-gray-300">Address</label><input required value={regAddress} onChange={e => setRegAddress(e.target.value)} className={inputClass} /></div>
                        
                        <div className="border-t pt-2 mt-2 bg-gray-50 p-2 rounded">
                            <label className="block text-xs mb-1 font-bold text-gray-700">Password Policy</label>
                            <ul className="text-xs text-gray-500 list-disc pl-4 mb-2">
                                <li>Min 12 characters (Passphrase recommended)</li>
                                <li>1 Uppercase, 1 Number</li>
                            </ul>
                            <input type="password" required value={regPassword} onChange={e => setRegPassword(e.target.value)} className={`${inputClass} mb-2`} placeholder="New Password" />
                            <input type="password" required value={regConfirmPassword} onChange={e => setRegConfirmPassword(e.target.value)} className={inputClass} placeholder="Confirm Password" />
                        </div>

                        {error && <p className="text-sm text-orange-600 font-bold p-2 bg-orange-50 rounded">{error}</p>}
                        <button type="submit" className="w-full py-2 bg-brand-600 text-white rounded-md">Create Account</button>
                    </form>
                )}

                {/* View: Recover Options (Forgot / Magic) */}
                {view === 'forgot_password' && (
                     <div className="space-y-5">
                         <h3 className="text-lg font-bold text-gray-900 dark:text-white">Account Recovery</h3>
                         <p className="text-sm text-gray-500">Enter your username or email.</p>
                         <div>
                             <input
                                 type="text"
                                 required
                                 value={resetIdentifier}
                                 onChange={(e) => setResetIdentifier(e.target.value)}
                                 className={inputClass}
                                 placeholder="email@example.com"
                             />
                         </div>
                         {error && <p className="text-sm text-orange-600">{error}</p>}
                         
                         <div className="space-y-3">
                            <button onClick={handleMagicLinkRequest} className="w-full py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-md font-medium">
                                ✨ Send Magic Sign-in Link
                            </button>
                            <div className="text-center text-xs text-gray-400">- OR -</div>
                            <button onClick={handleForgotPassword} className="w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 rounded-md">
                                Reset Password via SMS OTP
                            </button>
                         </div>
                         
                         <button type="button" onClick={() => setView('login')} className="w-full text-sm text-gray-500 pt-4">Cancel</button>
                     </div>
                )}

                {/* View: Magic Link Sent */}
                {view === 'magic_link_sent' && (
                    <div className="text-center">
                        <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
                            <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">Check your email</h3>
                        <p className="text-sm text-gray-500 mt-2">We sent a magic link to <strong>{resetIdentifier}</strong></p>
                        
                        <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-700 rounded border border-gray-200 text-left">
                            <p className="text-xs font-bold text-gray-400 uppercase mb-1">SIMULATED EMAIL INBOX:</p>
                            <p className="text-sm text-blue-600 underline break-all cursor-pointer" onClick={() => window.location.href = magicLinkUrl}>
                                {magicLinkUrl}
                            </p>
                            <p className="text-xs text-gray-400 mt-2">(Click above to simulate clicking email link)</p>
                        </div>
                        
                        <button onClick={() => setView('login')} className="mt-6 text-brand-600 text-sm font-medium">Back to Login</button>
                    </div>
                )}

                {/* View: Reset via OTP */}
                {view === 'reset_otp' && (
                     <form onSubmit={handleVerifyAndReset} className="space-y-5">
                         <h3 className="text-lg font-bold text-gray-900 dark:text-white">Verify & Reset</h3>
                         {message && <p className="text-xs bg-yellow-100 p-2 text-yellow-800 rounded font-mono break-all">{message}</p>}
                         <div>
                             <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Enter OTP</label>
                             <input type="text" required value={otp} onChange={(e) => setOtp(e.target.value)} className={inputClass} />
                         </div>
                         <div className="p-3 bg-gray-50 rounded border border-gray-200">
                             <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">New Password</label>
                             <input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={`${inputClass} mb-2`} />
                             <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} placeholder="Confirm" />
                             <p className="text-xs text-gray-500 mt-1">Min 12 chars, Uppercase, Number.</p>
                         </div>
                         {error && <p className="text-sm text-orange-600 font-bold">{error}</p>}
                         <button type="submit" className="w-full py-2 bg-brand-600 text-white rounded-md">Reset Password</button>
                     </form>
                )}

                {/* View: Force Change Password */}
                {view === 'force_change_password' && (
                     <form onSubmit={handleForceChange} className="space-y-5">
                         <h3 className="text-lg font-bold text-orange-600">Change Password Required</h3>
                         <p className="text-sm text-gray-500">For security reasons, you must set a new password before proceeding.</p>
                         {message && <p className="text-sm text-gray-600">{message}</p>}
                         <div>
                             <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">New Password</label>
                             <input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} />
                         </div>
                         <div>
                             <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Confirm Password</label>
                             <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} />
                         </div>
                         {error && <p className="text-sm text-orange-600">{error}</p>}
                         <button type="submit" className="w-full py-2 bg-brand-600 text-white rounded-md">Update Password</button>
                     </form>
                )}

                <div className="mt-8 text-center">
                    <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                        &larr; {t('backToPublic')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
