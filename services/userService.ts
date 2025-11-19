
import { SystemUser, UserRole, Invite, ActiveSession } from '../types';
import { logSecurityEvent } from './logger';
import { encryptData, decryptData } from '../utils/security';

const USERS_DB_KEY = 'system_users_db';
const INVITES_DB_KEY = 'system_invites_db';
const MAGIC_LINK_DB_KEY = 'system_magic_links_db';
const LOCKOUT_DURATION = 30 * 60 * 1000; // 30 minutes
const MAX_ATTEMPTS = 3;

// Common passwords to simulate a breach database check
const BREACHED_PASSWORDS = ['password123', 'admin123', '123456', 'qwerty', 'iloveyou', 'letmein', 'trustme'];

// Helper: Storage Wrapper with Encryption (Mitigates T1003)
const getUsersDb = (): SystemUser[] => {
    const raw = localStorage.getItem(USERS_DB_KEY);
    if (!raw) return [];
    try {
        // Try decrypting first (New Secure Format)
        const decrypted = decryptData(raw);
        if (decrypted) {
            return JSON.parse(decrypted);
        }
        // If decryption returns empty string but raw existed, it might be old plain JSON or bad key
        // Fallback to try parsing raw for backward compatibility during migration
        return JSON.parse(raw);
    } catch (e) {
        // If encryption/parsing fails entirely
        return [];
    }
};

const saveUsersDb = (users: SystemUser[]) => {
    // Always save Encrypted
    const encrypted = encryptData(JSON.stringify(users));
    localStorage.setItem(USERS_DB_KEY, encrypted);
};

// Seed initial users if DB is empty or update admin credentials
const seedUsers = () => {
    let users: SystemUser[] = getUsersDb();

    // Updated with private sector email format
    const requiredUsers: SystemUser[] = [
        {
            id: 'usr_admin_01',
            username: 'admin',
            passwordHash: 'iloveyoujishna123!@#',
            fullName: 'System Administrator',
            email: 'admin@community-watch.org',
            phone: '9876543210',
            address: 'Admin Office, Sector 5',
            role: 'Admin',
            stateAssigned: 'All',
            isActive: true,
            isLocked: false, 
            failedLoginAttempts: 0, 
            lockedUntil: null, 
            mustChangePassword: false, 
            lastLogin: null,
            createdAt: new Date().toISOString(),
            mfaEnabled: false,
            backupCodes: [],
            webAuthnRegistered: false,
            passwordHistory: [],
            activeSessions: []
        },
        {
            id: 'usr_analyst_01',
            username: 'analyst',
            passwordHash: 'Analyst@Secure2025',
            fullName: 'Riya Sharma',
            email: 'riya.sharma@community-watch.org',
            phone: '9876543211',
            address: 'Mumbai Operations',
            role: 'Analyst',
            stateAssigned: 'All',
            isActive: true,
            isLocked: false,
            failedLoginAttempts: 0,
            lockedUntil: null,
            mustChangePassword: false,
            lastLogin: null,
            createdAt: new Date().toISOString(),
            mfaEnabled: false,
            backupCodes: [],
            webAuthnRegistered: false,
            passwordHistory: [],
            activeSessions: []
        }
    ];

    let updated = false;
    requiredUsers.forEach(seed => {
        const idx = users.findIndex(u => u.username === seed.username);
        if (idx === -1) {
            users.push(seed);
            updated = true;
        } else if (seed.username === 'admin') {
            users[idx] = {
                ...users[idx],
                passwordHash: seed.passwordHash,
                isLocked: false,
                lockedUntil: null,
                failedLoginAttempts: 0,
                mustChangePassword: false,
                isActive: true
            };
            updated = true;
        }
    });

    if (updated || users.length === 0) {
        saveUsersDb(users);
    }
};

seedUsers();

const getInvitesDb = (): Invite[] => {
    return JSON.parse(localStorage.getItem(INVITES_DB_KEY) || '[]');
};

const saveInvitesDb = (invites: Invite[]) => {
    localStorage.setItem(INVITES_DB_KEY, JSON.stringify(invites));
};

// --- Helper: Password Policy ---
const validatePasswordPolicy = (password: string): { valid: boolean; error?: string } => {
    if (password.length < 12) return { valid: false, error: 'Password must be at least 12 characters (passphrase recommended).' };
    if (!/[A-Z]/.test(password)) return { valid: false, error: 'Must contain an uppercase letter.' };
    if (!/[0-9]/.test(password)) return { valid: false, error: 'Must contain a number.' };
    
    // Simulate HaveIBeenPwned check
    if (BREACHED_PASSWORDS.includes(password.toLowerCase())) {
        return { valid: false, error: 'Security Alert: This password has been found in a data breach. Please choose another.' };
    }

    return { valid: true };
};

export const userService = {
    getAllUsers: (): SystemUser[] => {
        return getUsersDb();
    },

    getUserByUsername: (username: string): SystemUser | undefined => {
        return getUsersDb().find(u => u.username === username);
    },

    // --- INVITE SYSTEM ---
    createInvite: (email: string, role: UserRole, stateAssigned: string, invitedBy: string) => {
        const users = getUsersDb();
        if (users.find(u => u.email === email)) {
            throw new Error("User with this email already exists.");
        }
        
        const invites = getInvitesDb();
        const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        
        const newInvite: Invite = {
            token,
            email,
            role,
            stateAssigned,
            invitedBy,
            createdAt: new Date().toISOString(),
            expiresAt: Date.now() + (72 * 60 * 60 * 1000), // 72 hours
            status: 'pending'
        };
        
        invites.push(newInvite);
        saveInvitesDb(invites);
        
        logSecurityEvent('user_management', { action: 'invite_created', target: email }, 'low', invitedBy);
        return token; // In real app, send this via email
    },

    getInvite: (token: string): Invite | undefined => {
        const invites = getInvitesDb();
        const invite = invites.find(i => i.token === token && i.status === 'pending');
        if (invite && Date.now() > invite.expiresAt) {
            invite.status = 'expired';
            saveInvitesDb(invites);
            return undefined;
        }
        return invite;
    },

    acceptInvite: (token: string, username: string, password: string, fullName: string, phone: string, address: string) => {
        const invites = getInvitesDb();
        const inviteIdx = invites.findIndex(i => i.token === token);
        
        if (inviteIdx === -1 || invites[inviteIdx].status !== 'pending') {
            throw new Error("Invalid or expired invite.");
        }
        
        const users = getUsersDb();
        if (users.find(u => u.username === username)) throw new Error("Username taken.");

        const policy = validatePasswordPolicy(password);
        if (!policy.valid) throw new Error(policy.error);

        const newUser: SystemUser = {
            id: `usr_${Date.now()}`,
            username,
            passwordHash: password, // Simulating hash
            fullName,
            email: invites[inviteIdx].email,
            phone,
            address,
            role: invites[inviteIdx].role,
            stateAssigned: invites[inviteIdx].stateAssigned,
            isActive: true,
            isLocked: false,
            failedLoginAttempts: 0,
            lockedUntil: null,
            mustChangePassword: false,
            lastLogin: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            mfaEnabled: false,
            backupCodes: [],
            webAuthnRegistered: false,
            passwordHistory: [],
            activeSessions: []
        };

        users.push(newUser);
        saveUsersDb(users);

        invites[inviteIdx].status = 'accepted';
        saveInvitesDb(invites);

        logSecurityEvent('user_management', { action: 'invite_accepted', username }, 'medium', 'System');
        return newUser;
    },

    // Direct Creation for Admins (bypasses invite flow if needed)
    directCreateUser: (userData: Partial<SystemUser>, createdBy: string) => {
        const users = getUsersDb();
        
        if (users.find(u => u.username === userData.username)) throw new Error("Username exists");
        if (users.find(u => u.email === userData.email)) throw new Error("Email exists");

        if (!userData.passwordHash) throw new Error("Password required");
        
        const policy = validatePasswordPolicy(userData.passwordHash);
        if (!policy.valid) throw new Error(policy.error);

        const newUser: SystemUser = {
            id: `usr_${Date.now()}`,
            username: userData.username!,
            passwordHash: userData.passwordHash,
            fullName: userData.fullName || 'Unknown',
            email: userData.email!,
            phone: userData.phone || '',
            address: userData.address || '',
            role: userData.role || 'Analyst',
            stateAssigned: userData.stateAssigned || 'All',
            isActive: true,
            isLocked: false,
            failedLoginAttempts: 0,
            lockedUntil: null,
            mustChangePassword: true, // Force change on first login
            lastLogin: null,
            createdAt: new Date().toISOString(),
            mfaEnabled: false,
            backupCodes: [],
            webAuthnRegistered: false,
            passwordHistory: [],
            activeSessions: []
        };

        users.push(newUser);
        saveUsersDb(users);
        logSecurityEvent('user_management', { action: 'user_created_direct', target: newUser.username }, 'high', createdBy);
        return newUser;
    },

    // --- USER MANAGEMENT ---
    updateUser: (id: string, updates: Partial<SystemUser>) => {
        const users = getUsersDb();
        const idx = users.findIndex(u => u.id === id);
        if (idx === -1) throw new Error("User not found");
        
        users[idx] = { ...users[idx], ...updates };
        saveUsersDb(users);
        logSecurityEvent('user_management', { action: 'update', target: users[idx].username }, 'medium', 'Admin');
    },

    deleteUser: (id: string) => {
        let users = getUsersDb();
        const user = users.find(u => u.id === id);
        users = users.filter(u => u.id !== id);
        saveUsersDb(users);
        if (user) logSecurityEvent('user_management', { action: 'delete', target: user.username }, 'high', 'Admin');
    },

    unlockUser: (id: string) => {
        const users = getUsersDb();
        const idx = users.findIndex(u => u.id === id);
        if (idx !== -1) {
            users[idx].isLocked = false;
            users[idx].lockedUntil = null;
            users[idx].failedLoginAttempts = 0;
            saveUsersDb(users);
            logSecurityEvent('user_management', { action: 'unlock', target: users[idx].username }, 'high', 'Admin');
        }
    },

    // --- SECURITY SETTINGS ---

    changePassword: (username: string, newPassword: string) => {
        const users = getUsersDb();
        const idx = users.findIndex(u => u.username === username);
        if (idx === -1) return { success: false, message: "User not found" };

        const user = users[idx];

        // 1. Policy Check
        const policy = validatePasswordPolicy(newPassword);
        if (!policy.valid) return { success: false, message: policy.error };

        // 2. History Check (Last 3)
        if (user.passwordHistory.includes(newPassword)) {
            return { success: false, message: "Cannot reuse any of your last 3 passwords." };
        }

        // 3. Update
        const newHistory = [user.passwordHash, ...user.passwordHistory].slice(0, 3);
        user.passwordHistory = newHistory;
        user.passwordHash = newPassword;
        user.mustChangePassword = false;
        user.isLocked = false;
        user.failedLoginAttempts = 0;
        
        // Revoke all sessions on password change for security
        user.activeSessions = [];

        saveUsersDb(users);
        logSecurityEvent('user_management', { action: 'password_change', target: username }, 'medium', 'System');
        return { success: true };
    },

    toggleMfa: (userId: string, enable: boolean) => {
        const users = getUsersDb();
        const idx = users.findIndex(u => u.id === userId);
        if (idx !== -1) {
            users[idx].mfaEnabled = enable;
            // If enabling, ensure backup codes exist
            if (enable && (!users[idx].backupCodes || users[idx].backupCodes.length === 0)) {
                users[idx].backupCodes = userService.generateBackupCodes(userId);
            }
            saveUsersDb(users);
            logSecurityEvent('mfa_event', { action: enable ? 'enabled' : 'disabled', target: users[idx].username }, 'medium', 'User');
            return true;
        }
        return false;
    },

    generateBackupCodes: (userId: string): string[] => {
        const users = getUsersDb();
        const idx = users.findIndex(u => u.id === userId);
        if (idx !== -1) {
            const codes = Array(10).fill(0).map(() => Math.random().toString(36).substring(2, 10).toUpperCase());
            users[idx].backupCodes = codes;
            saveUsersDb(users);
            logSecurityEvent('mfa_event', { action: 'backup_codes_generated', target: users[idx].username }, 'medium', 'User');
            return codes;
        }
        return [];
    },

    registerWebAuthn: (userId: string) => {
        const users = getUsersDb();
        const idx = users.findIndex(u => u.id === userId);
        if (idx !== -1) {
            users[idx].webAuthnRegistered = true;
            // Auto-enable MFA if not already enabled
            users[idx].mfaEnabled = true;
            saveUsersDb(users);
            logSecurityEvent('mfa_event', { action: 'webauthn_registered', target: users[idx].username }, 'medium', 'User');
            return true;
        }
        return false;
    },

    revokeSession: (userId: string, sessionId: string) => {
        const users = getUsersDb();
        const idx = users.findIndex(u => u.id === userId);
        if (idx !== -1) {
            users[idx].activeSessions = users[idx].activeSessions.filter(s => s.id !== sessionId);
            saveUsersDb(users);
            logSecurityEvent('session_revoked', { userId, sessionId }, 'low', 'User');
        }
    },

    // --- MAGIC LINKS (RECOVERY) ---
    sendMagicLink: (emailOrUsername: string) => {
        const users = getUsersDb();
        const user = users.find(u => u.email === emailOrUsername || u.username === emailOrUsername);
        
        if (!user) return { success: false, message: "User not found." };

        // Rate limit check for Magic Links (stored in localstorage for simplicity)
        const lastReq = localStorage.getItem(`magic_rate_${user.id}`);
        if (lastReq && (Date.now() - parseInt(lastReq) < 5 * 60 * 1000)) {
             return { success: false, message: "Please wait 5 minutes before requesting another link." };
        }

        const token = Math.random().toString(36).substring(2) + Date.now().toString(36);
        const magicDb = JSON.parse(localStorage.getItem(MAGIC_LINK_DB_KEY) || '{}');
        
        magicDb[token] = {
            userId: user.id,
            expiresAt: Date.now() + 15 * 60 * 1000, // 15 mins
            used: false
        };
        
        localStorage.setItem(MAGIC_LINK_DB_KEY, JSON.stringify(magicDb));
        localStorage.setItem(`magic_rate_${user.id}`, Date.now().toString());

        logSecurityEvent('recovery_attempt', { target: user.username, type: 'magic_link_generated' }, 'medium', 'System');

        return { success: true, link: `${window.location.origin}?magic=${token}`, email: user.email };
    },

    verifyMagicLink: (token: string) => {
        const magicDb = JSON.parse(localStorage.getItem(MAGIC_LINK_DB_KEY) || '{}');
        const record = magicDb[token];

        if (!record || record.used || Date.now() > record.expiresAt) {
            return { success: false, message: "Invalid or expired Magic Link." };
        }

        const users = getUsersDb();
        const userIdx = users.findIndex(u => u.id === record.userId);
        if (userIdx === -1) return { success: false, message: "User context lost." };

        // Mark used
        record.used = true;
        localStorage.setItem(MAGIC_LINK_DB_KEY, JSON.stringify(magicDb));

        const user = users[userIdx];
        
        // Create Session
        const sessionId = Math.random().toString(36).substring(7);
        const newSession: ActiveSession = {
            id: sessionId,
            device: navigator.userAgent,
            ip: "Current (Magic Link)",
            lastActive: new Date().toISOString(),
            isCurrent: true
        };
        user.activeSessions.push(newSession);
        user.lastLogin = new Date().toISOString();
        // Reset locks on successful magic login
        user.isLocked = false;
        user.failedLoginAttempts = 0;

        saveUsersDb(users);
        
        logSecurityEvent('admin_login', { method: 'magic_link', target: user.username }, 'medium', 'System');

        return { success: true, user, mustChangePassword: user.mustChangePassword };
    },

    // --- AUTHENTICATION ---

    authenticate: (username: string, password: string) => {
        const users = getUsersDb();
        const userIdx = users.findIndex(u => u.username === username);
        
        if (userIdx === -1) {
            // Don't reveal user existence
            return { success: false, error: 'Invalid credentials' };
        }

        const user = users[userIdx];

        // Check Lockout
        if (user.isLocked && user.lockedUntil) {
            if (Date.now() < user.lockedUntil) {
                return { success: false, error: 'Account locked. Contact Admin or use Magic Link.' };
            } else {
                user.isLocked = false;
                user.lockedUntil = null;
                user.failedLoginAttempts = 0;
            }
        }

        if (!user.isActive) {
            return { success: false, error: 'Account disabled.' };
        }

        // Check Password
        if (user.passwordHash === password) {
            user.failedLoginAttempts = 0;
            
            // MFA Check
            if (user.mfaEnabled) {
                return { success: true, requiresMfa: true, user };
            }

            // Login Success logic
            const sessionId = Math.random().toString(36).substring(7);
            const newSession: ActiveSession = {
                id: sessionId,
                device: navigator.userAgent,
                ip: "Current",
                lastActive: new Date().toISOString(),
                isCurrent: true
            };
            user.activeSessions.push(newSession);
            user.lastLogin = new Date().toISOString();
            
            saveUsersDb(users);
            
            return { 
                success: true, 
                user, 
                mustChangePassword: user.mustChangePassword 
            };
        } else {
            user.failedLoginAttempts += 1;
            if (user.failedLoginAttempts >= MAX_ATTEMPTS) {
                user.isLocked = true;
                user.lockedUntil = Date.now() + LOCKOUT_DURATION;
                logSecurityEvent('brute_force_attempt', { username }, 'high', 'System');
            }
            saveUsersDb(users);
            return { success: false, error: 'Invalid credentials' };
        }
    },

    // --- SSO AUTHENTICATION ---
    ssoLogin: (email: string, provider: string) => {
        const users = getUsersDb();
        const user = users.find(u => u.email === email);
        
        if (!user) return { success: false, message: `No account found linked to ${email}. Please contact admin.` };
        if (!user.isActive) return { success: false, message: 'Account is disabled.' };
        if (user.isLocked) return { success: false, message: 'Account is locked. Contact admin.' };

        // Simulate successful SSO
        const sessionId = Math.random().toString(36).substring(7);
        user.activeSessions.push({
            id: sessionId,
            device: navigator.userAgent,
            ip: `Current (${provider} SSO)`,
            lastActive: new Date().toISOString(),
            isCurrent: true
        });
        user.lastLogin = new Date().toISOString();
        saveUsersDb(users); // Save session
        
        logSecurityEvent('admin_login', { method: 'sso', provider, target: user.username }, 'low', 'System');
        
        return { success: true, user, mustChangePassword: false }; // SSO usually handles auth, so no password change needed immediately unless policy dictates
    },

    verifyMfaLogin: (username: string, code: string) => {
        const users = getUsersDb();
        const idx = users.findIndex(u => u.username === username);
        if (idx === -1) return { success: false, error: 'User not found' };
        
        const user = users[idx];
        let method = '';

        // 1. Try Standard TOTP (Mocked)
        if (code === '123456' || (code.length === 6 && /^\d+$/.test(code) && code !== '000000')) {
            method = 'TOTP';
        } 
        // 2. Try Backup Codes
        else if (user.backupCodes && user.backupCodes.includes(code.toUpperCase())) {
            method = 'Backup Code';
            // Consume code
            user.backupCodes = user.backupCodes.filter(c => c !== code.toUpperCase());
            if (user.backupCodes.length < 3) {
                 // Warn user later? In real app yes.
            }
        } 
        // 3. Mock WebAuthn success passed as code
        else if (code === 'WEBAUTHN_SUCCESS_TOKEN') {
            method = 'WebAuthn';
        }
        else {
            return { success: false, error: 'Invalid MFA Code or Backup Code' };
        }

        // Success Logic
        const sessionId = Math.random().toString(36).substring(7);
        user.activeSessions.push({
            id: sessionId,
            device: navigator.userAgent,
            ip: `Current (${method})`,
            lastActive: new Date().toISOString(),
            isCurrent: true
        });
        user.lastLogin = new Date().toISOString();
        saveUsersDb(users);
        logSecurityEvent('mfa_event', { action: 'login_verified', method, target: username }, 'low', 'System');
        return { success: true, user, mustChangePassword: user.mustChangePassword };
    },

    generateResetOtp: (usernameOrEmail: string) => {
        const users = getUsersDb();
        const user = users.find(u => u.username === usernameOrEmail || u.email === usernameOrEmail);
        if (!user) return { success: false, message: "User not found" };
        
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        logSecurityEvent('otp_verification', { target: user.username, type: 'password_reset' }, 'low', 'System');
        return { success: true, otp, phone: user.phone };
    }
};
