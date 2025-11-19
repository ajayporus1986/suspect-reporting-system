
export type IdentityTier = 'Tier 1' | 'Tier 2' | 'Tier 3';

export type UserRole = 'Admin' | 'Analyst' | 'NGO' | 'Police' | 'Reviewer' | 'Forensic';

export interface ActiveSession {
    id: string;
    device: string;
    ip: string;
    lastActive: string;
    isCurrent: boolean;
}

export interface SystemUser {
    id: string;
    username: string;
    passwordHash: string; // In real app, bcrypt hash.
    fullName: string;
    email: string;
    phone: string;
    address: string; // Added as per requirement
    role: UserRole;
    stateAssigned: string; // For RBAC data scoping
    isActive: boolean;
    isLocked: boolean;
    failedLoginAttempts: number;
    lockedUntil: number | null;
    mustChangePassword: boolean;
    lastLogin: string | null;
    createdAt: string;
    
    // Security Enhancements
    mfaEnabled: boolean;
    mfaSecret?: string; // Simulated secret
    backupCodes: string[]; // Hashed in prod, plaintext for demo simulation
    webAuthnRegistered: boolean; // Has a passkey?
    passwordHistory: string[]; // Store last 3 hashes to prevent reuse
    activeSessions: ActiveSession[];
}

export interface Invite {
    token: string;
    email: string;
    role: UserRole;
    stateAssigned: string;
    invitedBy: string;
    createdAt: string;
    expiresAt: number;
    status: 'pending' | 'accepted' | 'expired';
}

export interface LocationCoords {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp?: number;
}

export interface ForensicMetadata {
  make?: string;
  model?: string;
  dateTimeOriginal?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  software?: string;
  digitalSignature: string; // HMAC-SHA256 of the file content
}

export interface EvidenceFile {
  name: string;
  type: string;
  size: number;
  dataUrl: string; // Base64 string for storage
  hash: string; // SHA-256 Hash for Chain of Custody
  timestamp: string; // ISO String
  forensics?: ForensicMetadata;
}

export interface NetworkInfo {
    effectiveType?: string;
    rtt?: number;
    downlink?: number;
    saveData?: boolean;
}

export interface BrowserMetadata {
    userAgent: string;
    platform: string;
    language: string;
    vendor: string;
    cookiesEnabled: boolean;
    doNotTrack: string | null;
    screenResolution: string;
    colorDepth: number;
    pixelDepth: number;
    deviceMemory: string | number;
    hardwareConcurrency: string | number;
    timezone: string;
    touchSupport: boolean;
    // Advanced Fingerprinting
    canvasHash: string | null;
    webglRenderer: string | null;
    networkInfo: NetworkInfo;
    audioContextHash: string | null;
}

export interface ConsentRecord {
    version: string;
    timestamp: string;
    ipAddress: string;
    userAgent: string;
    purposes: {
        dataProcessing: boolean;
        locationTracking: boolean;
        mediaAccess: boolean;
        leSharing: boolean; // Law Enforcement Sharing
    };
}

export interface InternalNote {
    id: string;
    text: string;
    author: string;
    role: string;
    timestamp: string;
    isSystemLog?: boolean;
}

export interface ReportData {
  caseId: string;
  reportHash: string;
  reportType: 'Illegal Immigrant' | 'Suspicious Person';
  priority: 'LOW' | 'HIGH';
  credibilityScore: number;
  submissionTimestamp: string; // ISO String
  reporter: {
    tier: IdentityTier;
    name?: string;
    phone?: string;
    phoneHash?: string;
    ipAddress: string;
    deviceFingerprint: string;
    browserMetadata: BrowserMetadata;
  };
  suspect: {
    name: string;
    fathersName: string; 
    age: string;
    gender: 'Male' | 'Female' | 'Other' | '';
    race: string;
    height: string;
    weight: string;
    weightDetails: string; // Added for specificity
    build: string;
    hair: string;
    facialHair: string; 
    eyeColor: string;
    skinColor: string; // Added as per doc/screenshot
    facialDetails: string;
    tattoos: string;
    mannerisms: string;
    voice: string;
    
    // Clothing breakdown
    clothingOuterwear: string;
    clothingTop: string;
    clothingPants: string;
    clothingShoes: string;
    clothingAccessories: string;
    
    // Vehicle breakdown
    vehicleType: string;
    vehicleModel: string;
    vehicleCondition: string;
    vehiclePlate: string;
    vehicleDirection: string; // Specific to vehicle movement

    // Behavior
    behaviors: string[];
    behaviorDetails: string;
  };
  incident: {
    date: string;
    time: string;
    lighting: string;
    weather: string;
    environmentalConditions: string;
    environmentalAudio: EvidenceFile | null; 
    sequenceOfEvents: string;
    wordsSpoken: string;
    directionOfMovement: string; // General direction of suspect
    cctvNearby: 'Yes' | 'No' | 'Not sure' | '';
    cctvDetails: string;
    previousSightings: 'Yes' | 'No' | 'Not sure' | '';
    previousSightingsDetails: string;
    fullDescription: string;
    audioEvidence: EvidenceFile | null;
  };
  location: {
    autoGps: LocationCoords | null;
    state: string;
    city: string;
    pincode: string;
    manualAddress: string;
    landmark: string;
    landmarkPhoto: EvidenceFile | null;
  };
  evidencePhotos: EvidenceFile[];
  riskFactors: string[];
  triageStatus: 'Pending' | 'Under Review' | 'Escalated';
  reportStatus: 'Pending' | 'Under Review' | 'Verified' | 'False Alarm' | 'Closed';
  consent: ConsentRecord;
  digitalSignature: string; // Signature of the entire report object
  internalNotes?: InternalNote[];
  
  // Ticket Management
  reviewRequested?: UserRole | null;
  assignedTo?: string;
}

export interface SecurityLog {
  id: string;
  eventType: 'admin_login' | 'brute_force_attempt' | 'report_submitted' | 'critical_report_alert' | 'otp_verification' | 'user_management' | 'mfa_event' | 'session_revoked' | 'recovery_attempt';
  eventData: Record<string, any>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  ipAddress: string;
  timestamp: string;
}

export interface AuditLog {
  id: string;
  reportId: string;
  action: 'status_updated' | 'report_viewed' | 'report_downloaded' | 'note_added';
  actor: string;
  actorType: 'admin' | 'system';
  details: Record<string, any>;
  timestamp: string;
}

export interface TestResult {
    id: string;
    category: 'Unit' | 'Integration' | 'Security' | 'IAM' | 'Forensics' | 'Compliance' | 'Performance' | 'Localization' | 'System';
    name: string;
    status: 'PASS' | 'FAIL' | 'WARNING';
    message: string;
    timestamp: string;
}

// --- REPORTING SYSTEM TYPES ---
export type ReportFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'realtime';

export interface ReportingRecipient {
    id: string;
    email: string;
    stateName: string;
    personOrDepartment: string;
    frequency: ReportFrequency;
    active: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface ReportDeliveryLog {
    id: string;
    recipientId: string;
    recipientEmail: string;
    frequency: ReportFrequency;
    status: 'sent' | 'failed';
    messageId?: string;
    attemptedAt: string;
    details?: string; // For storing simulated email content preview
}
