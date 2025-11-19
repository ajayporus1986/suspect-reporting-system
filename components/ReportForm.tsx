
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { ReportData, LocationCoords, BrowserMetadata, EvidenceFile, ConsentRecord } from '../types';
import { INDIAN_STATES, STATE_CITY_MAP, HIGH_RISK_PINCODES, LIGHTING_CONDITIONS, WEATHER_CONDITIONS, SUSPECT_BEHAVIORS, VEHICLE_TYPES, BUILD_TYPES, WEIGHT_RANGES, SKIN_COLORS, FACIAL_HAIR_TYPES, CRITICAL_KEYWORDS } from '../constants';
import { PersonIcon } from './icons/PersonIcon';
import { LocationIcon } from './icons/LocationIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { FlagIcon } from './icons/FlagIcon';
import { DocumentCheckIcon } from './icons/DocumentCheckIcon';
import { sanitizeInput, encryptData, isValidIndianMobile, signData } from '../utils/security';
import { generatePdfReport } from '../utils/pdfGenerator';
import { sendOtp, verifyOtp } from '../services/otpService';
import { logSecurityEvent } from '../services/logger';
import { trackFunnelStep } from '../services/analyticsService';
import { generateFileHash, generateDigitalSignature, extractExifData } from '../utils/forensics';
import { getDetailedBrowserMetadata } from '../utils/fingerprint';
import { useLanguage } from '../contexts/LanguageContext';
import { UploadIcon } from './icons/UploadIcon';

declare const CryptoJS: any;
declare global {
    interface Window {
        QRCode: any;
    }
}

// --- Helper Functions ---
const generateCaseId = () => `MH-PUN-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90000) + 10000).padStart(5, '0')}`;
const hashData = (data: string) => CryptoJS.SHA256(data).toString(CryptoJS.enc.Hex);
const countWords = (str: string) => str.trim().split(/\s+/).filter(w => w.length > 0).length;
const generateRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

// File helper to convert to Base64 and Extract Forensics
const fileToBase64 = (file: File | Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
};

// Enhanced File Processor with Forensic Analysis
const processFile = async (file: File | Blob, fileName?: string): Promise<EvidenceFile> => {
    const name = fileName || (file instanceof File ? file.name : 'unknown_file');
    const type = file.type;
    
    // 1. Generate Cryptographic Hash (Chain of Custody)
    const hash = await generateFileHash(file);
    
    // 2. Convert to Base64 for Storage
    const dataUrl = await fileToBase64(file);
    
    // 3. Extract Forensics (if image)
    let forensics = undefined;
    if (file instanceof File && file.type.startsWith('image/')) {
        const exif = await extractExifData(file);
        forensics = {
            ...exif,
            digitalSignature: generateDigitalSignature(hash) // Sign the hash
        };
    }

    return {
        name,
        type,
        size: file.size,
        hash,
        dataUrl,
        timestamp: new Date().toISOString(),
        forensics
    };
};

const getDeviceFingerprint = () => {
    const fingerprint = [
        navigator.userAgent,
        navigator.language,
        window.screen.width,
        window.screen.height,
        new Date().getTimezoneOffset()
    ].join('-');
    return hashData(fingerprint);
};

// --- Child Components ---

const ConsentModal: React.FC<{ onAgree: (consent: ConsentRecord) => void, onCancel: () => void }> = ({ onAgree, onCancel }) => {
    const [consents, setConsents] = useState({
        dataProcessing: false,
        locationTracking: false,
        mediaAccess: false,
        leSharing: false,
        declaration: false
    });

    const handleAgree = () => {
        const record: ConsentRecord = {
            version: "COMMUNITY-V1.0",
            timestamp: new Date().toISOString(),
            ipAddress: "CLIENT_IP", // Placeholder, actual IP captured in backend/App
            userAgent: navigator.userAgent,
            purposes: consents
        };
        onAgree(record);
    };

    // Check if all 5 are true
    const allChecked = consents.dataProcessing && consents.locationTracking && consents.mediaAccess && consents.leSharing && consents.declaration;

    return (
        <div className="fixed inset-0 z-[100] bg-black bg-opacity-80 flex justify-center items-center p-4 backdrop-blur-sm">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-lg w-full p-6 border border-gray-200 dark:border-gray-700 max-h-[90vh] overflow-y-auto">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Community Consent</h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                    We prioritize your safety and data privacy. Please review and agree to the following:
                </p>
                
                <div className="space-y-3 mb-6">
                    <label className="flex items-start space-x-3 p-3 rounded border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                        <input type="checkbox" className="mt-1 w-4 h-4 text-brand-600 rounded" checked={consents.dataProcessing} onChange={e => setConsents({...consents, dataProcessing: e.target.checked})} />
                        <div className="text-sm text-gray-700 dark:text-gray-300">
                            <span className="font-bold block">Data Processing</span>
                            I consent to the collection of this report for community safety purposes.
                        </div>
                    </label>

                    <label className="flex items-start space-x-3 p-3 rounded border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                        <input type="checkbox" className="mt-1 w-4 h-4 text-brand-600 rounded" checked={consents.locationTracking} onChange={e => setConsents({...consents, locationTracking: e.target.checked})} />
                        <div className="text-sm text-gray-700 dark:text-gray-300">
                            <span className="font-bold block">Location Data</span>
                            I consent to the capture of GPS coordinates for mapping incidents.
                        </div>
                    </label>
                    
                    <label className="flex items-start space-x-3 p-3 rounded border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                        <input type="checkbox" className="mt-1 w-4 h-4 text-brand-600 rounded" checked={consents.mediaAccess} onChange={e => setConsents({...consents, mediaAccess: e.target.checked})} />
                        <div className="text-sm text-gray-700 dark:text-gray-300">
                            <span className="font-bold block">Media Storage</span>
                            I consent to the storage of uploaded photos/audio.
                        </div>
                    </label>

                    <label className="flex items-start space-x-3 p-3 rounded border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                        <input type="checkbox" className="mt-1 w-4 h-4 text-brand-600 rounded" checked={consents.leSharing} onChange={e => setConsents({...consents, leSharing: e.target.checked})} />
                        <div className="text-sm text-gray-700 dark:text-gray-300">
                            <span className="font-bold block">Sharing with Authorities</span>
                            I understand this data may be shared with Police if a credible threat is identified.
                        </div>
                    </label>

                    <label className="flex items-start space-x-3 p-3 rounded border-l-4 border-l-brand-600 border border-gray-200 dark:border-gray-600 bg-brand-50 dark:bg-brand-900/10 hover:bg-brand-100 cursor-pointer">
                        <input type="checkbox" className="mt-1 w-4 h-4 text-brand-600 rounded" checked={consents.declaration} onChange={e => setConsents({...consents, declaration: e.target.checked})} />
                        <div className="text-sm text-gray-700 dark:text-gray-300">
                            <span className="font-bold block text-brand-700 dark:text-brand-400">Truthfulness</span>
                            I declare that the information provided is true and not malicious.
                        </div>
                    </label>
                </div>

                <div className="flex gap-3">
                    <button onClick={onCancel} className="flex-1 px-4 py-2 border border-gray-300 rounded text-gray-600 hover:bg-gray-100">Cancel</button>
                    <button 
                        onClick={handleAgree} 
                        disabled={!allChecked}
                        className={`flex-1 px-4 py-2 rounded text-white font-bold ${allChecked ? 'bg-brand-600 hover:bg-brand-700' : 'bg-gray-400 cursor-not-allowed'}`}
                    >
                        I Agree & Submit
                    </button>
                </div>
            </div>
        </div>
    );
};

const Stepper: React.FC<{ currentStep: number }> = ({ currentStep }) => {
    const { t } = useLanguage();
    const steps = [
        { num: 1, title: t('stepType'), icon: <FlagIcon className="w-5 h-5" /> },
        { num: 2, title: t('stepSuspect'), icon: <PersonIcon className="w-5 h-5" /> },
        { num: 3, title: t('stepLocation'), icon: <LocationIcon className="w-5 h-5" /> },
        { num: 4, title: t('stepReview'), icon: <CheckCircleIcon className="w-5 h-5" /> },
        { num: 5, title: t('stepConfirmation'), icon: <DocumentCheckIcon className="w-5 h-5" /> },
    ];

    return (
        <div className="flex space-x-2 mb-6 justify-center overflow-x-auto py-2">
            {steps.map((step) => (
                <div key={step.title} className={`flex-shrink-0 flex items-center px-3 py-2 rounded-full text-sm font-medium transition-colors ${currentStep === step.num ? 'bg-blue-100 text-blue-700 border border-blue-300' : currentStep > step.num ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-500 border border-gray-200'}`}>
                    <span className={`mr-2 ${currentStep === step.num ? 'text-blue-600' : currentStep > step.num ? 'text-green-600' : 'text-gray-400'}`}>{step.icon}</span>
                    {step.title}
                </div>
            ))}
        </div>
    );
};

const StyledFileInput: React.FC<{ 
    label: string; 
    subLabel: string; 
    onChange: (files: FileList | null) => void; 
    multiple?: boolean;
    required?: boolean; 
}> = ({ label, subLabel, onChange, multiple, required }) => {
  const [fileName, setFileName] = useState("No file selected.");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { t } = useLanguage();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFileName(e.target.files.length === 1 ? e.target.files[0].name : `${e.target.files.length} files selected`);
      onChange(e.target.files);
    } else {
      setFileName("No file selected.");
      onChange(null);
    }
  };

  return (
    <div className="mb-4">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label} {required && <span className="text-orange-500">*</span>}
      </label>
      <div className="flex items-center shadow-sm">
        <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 border border-gray-300 bg-gray-50 text-gray-700 text-sm font-medium rounded-l-md hover:bg-gray-100 transition-colors"
        >
            {t('browse')}
        </button>
        <input
            type="text"
            readOnly
            value={fileName}
            className="flex-1 min-w-0 block w-full px-3 py-2 rounded-r-md border border-l-0 border-gray-300 bg-white text-gray-900 text-sm cursor-default focus:ring-0 focus:border-gray-300"
        />
        <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            multiple={multiple}
            accept="image/*"
            onChange={handleFileChange}
        />
      </div>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{subLabel}</p>
    </div>
  );
};

const AudioRecorder: React.FC<{ onAudioRecorded: (blob: Blob) => void, label: string }> = ({ onAudioRecorded, label }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [duration, setDuration] = useState(0);
    const [hasRecorded, setHasRecorded] = useState(false);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const timerRef = useRef<number | null>(null);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            const chunks: BlobPart[] = [];

            mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
            mediaRecorder.onstop = () => {
                const blob = new Blob(chunks, { type: 'audio/webm' });
                onAudioRecorded(blob);
                setHasRecorded(true);
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            setIsRecording(true);
            timerRef.current = window.setInterval(() => {
                setDuration(prev => prev + 1);
            }, 1000);
        } catch (e) {
            console.error("Error accessing microphone:", e);
            alert("Could not access microphone. Please allow permissions.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (timerRef.current) clearInterval(timerRef.current);
        }
    };

    return (
        <div className="mb-3">
            {!isRecording && !hasRecorded && (
                <button type="button" onClick={startRecording} className="inline-flex items-center px-3 py-2 border border-blue-300 text-blue-700 bg-blue-50 hover:bg-blue-100 shadow-sm text-sm font-medium rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors">
                    <span className="mr-1">🎤</span> {label}
                </button>
            )}
            {isRecording && (
                <button type="button" onClick={stopRecording} className="inline-flex items-center px-3 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-orange-600 hover:bg-orange-700 animate-pulse">
                    ⏹ Stop Recording ({duration}s)
                </button>
            )}
            {hasRecorded && (
                <div className="flex items-center text-green-600 text-sm">
                    <CheckCircleIcon className="w-5 h-5 mr-1" /> Audio Recorded ({duration}s)
                    <button type="button" onClick={() => { setHasRecorded(false); setDuration(0); }} className="ml-3 text-orange-500 text-xs underline">Retake</button>
                </div>
            )}
        </div>
    );
};

const ReviewRow = ({ label, value }: { label: string, value: string | number }) => (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 py-2 border-b border-gray-100 dark:border-gray-700 last:border-0">
        <div className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</div>
        <div className="sm:col-span-2 text-sm font-medium text-gray-900 dark:text-white break-words">{value || '-'}</div>
    </div>
);

// --- Main Form Component ---

interface ReportFormProps {
    onReportSubmit: (report: ReportData) => void;
    isGeoBlocked: boolean | null;
    maliciousReporterDb: Record<string, number>;
    ipAddress: string | null;
}

const initialFormData = {
    // Suspect
    name: '', fathersName: '', age: '', gender: '', race: '', height: '', weight: '', weightDetails: '', build: '',
    hair: '', facialHair: '', eyeColor: '', skinColor: '', facialDetails: '', tattoos: '', mannerisms: '', voice: '',
    clothingOuterwear: '', clothingTop: '', clothingPants: '', clothingShoes: '', clothingAccessories: '',
    vehicleType: '', vehicleModel: '', vehicleCondition: '', vehiclePlate: '', vehicleDirection: '',
    behaviors: [] as string[], behaviorDetails: '',
    
    // Location & Incident
    state: '', city: '', pincode: '', manualAddress: '', landmark: '',
    incidentDate: new Date().toISOString().split('T')[0],
    incidentTime: '',
    lighting: '', weather: '',
    environmentalConditions: '',
    
    // Updated Fields
    sequenceOfEvents: '',
    wordsSpoken: '',
    directionOfMovement: '',
    cctvNearby: '' as 'Yes' | 'No' | 'Not sure' | '',
    cctvDetails: '',
    previousSightings: '' as 'Yes' | 'No' | 'Not sure' | '',
    previousSightingsDetails: '',
    fullDescription: '',
    
    // Reporter
    reporterName: '', reporterPhone: '',
};

const ReportForm: React.FC<ReportFormProps> = ({ onReportSubmit, isGeoBlocked, maliciousReporterDb, ipAddress }) => {
  const { t } = useLanguage();
  const [step, setStep] = useState(1);
  const [reportType, setReportType] = useState<'Illegal Immigrant' | 'Suspicious Person' | null>(null);
  
  // --- Randomized Captcha State ---
  const [captchaNum1, setCaptchaNum1] = useState(generateRandomInt(1, 9));
  const [captchaNum2, setCaptchaNum2] = useState(generateRandomInt(1, 9));
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  
  const [verificationMethod, setVerificationMethod] = useState<'otp' | 'anonymous'>('otp');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  
  // --- Randomized Anonymous Captcha State ---
  const [anonNum1, setAnonNum1] = useState(generateRandomInt(1, 9));
  const [anonNum2, setAnonNum2] = useState(generateRandomInt(1, 9));
  const [anonCaptchaAnswer, setAnonCaptchaAnswer] = useState('');
  const [verificationError, setVerificationError] = useState('');

  const [formData, setFormData] = useState(initialFormData);
  const [landmarkPhoto, setLandmarkPhoto] = useState<File | null>(null);
  const [evidencePhotos, setEvidencePhotos] = useState<File[]>([]);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [envAudioBlob, setEnvAudioBlob] = useState<Blob | null>(null);
  
  const [gps, setGps] = useState<LocationCoords | null>(null);
  const [locationStatus, setLocationStatus] = useState('Not Fetched');
  const [pincodeStatus, setPincodeStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [submittedLink, setSubmittedLink] = useState('');
  const [submittedCaseId, setSubmittedCaseId] = useState('');
  const [finalReportData, setFinalReportData] = useState<ReportData | null>(null);
  
  const [showConsent, setShowConsent] = useState(false);
  const [pendingReporterId, setPendingReporterId] = useState<any>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const deviceFingerprint = getDeviceFingerprint();
  const qrRef = useRef<HTMLDivElement>(null);

  // Standard Input Style: Force white background and dark text
  const inputClass = "w-full rounded-md border border-gray-300 px-3 py-2 bg-white text-gray-900 focus:ring-brand-500 focus:border-brand-500";

  // Analytics Tracking for Funnel
  useEffect(() => {
    trackFunnelStep(step);
  }, [step]);

  // Refresh captcha when step changes to 1 or 4 to ensure randomness
  useEffect(() => {
    if (step === 1) {
        setCaptchaNum1(generateRandomInt(1, 9));
        setCaptchaNum2(generateRandomInt(1, 9));
        setCaptchaAnswer('');
        setCaptchaError('');
    }
    if (step === 4 && verificationMethod === 'anonymous') {
        setAnonNum1(generateRandomInt(1, 9));
        setAnonNum2(generateRandomInt(1, 9));
        setAnonCaptchaAnswer('');
    }
  }, [step, verificationMethod]);

  // --- Auto-Save Functionality ---
  useEffect(() => {
    // Restore on mount
    const saved = localStorage.getItem('ngo_report_draft');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.timestamp && (Date.now() - parsed.timestamp < 24 * 60 * 60 * 1000)) {
                setFormData(parsed.data);
                if (parsed.reportType) setReportType(parsed.reportType);
            } else {
                localStorage.removeItem('ngo_report_draft');
            }
        } catch (e) { console.error("Failed to restore draft", e); }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
        const dataToSave = {
            data: formData,
            reportType,
            timestamp: Date.now()
        };
        localStorage.setItem('ngo_report_draft', JSON.stringify(dataToSave));
    }, 2000);
    return () => clearTimeout(timer);
  }, [formData, reportType]);

  // --- QR Code Generation ---
  useEffect(() => {
    if (step === 5 && submittedLink && qrRef.current && window.QRCode) {
        qrRef.current.innerHTML = '';
        new window.QRCode(qrRef.current, {
            text: submittedLink,
            width: 128,
            height: 128
        });
    }
  }, [step, submittedLink]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value })); 
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const { value, checked } = e.target;
      setFormData(prev => {
          const newBehaviors = checked 
            ? [...prev.behaviors, value] 
            : prev.behaviors.filter(b => b !== value);
          return { ...prev, behaviors: newBehaviors };
      });
  };

  const handleStep1Verify = (e: React.FormEvent) => {
      e.preventDefault();
      if (!reportType) {
          setCaptchaError("Please select a report type above before continuing.");
          return;
      }
      const val = parseInt(captchaAnswer, 10);
      if (!isNaN(val) && val === captchaNum1 + captchaNum2) {
          setCaptchaError('');
          setStep(2);
      } else {
          setCaptchaError("Incorrect security answer.");
          // Refresh captcha on failure
          setCaptchaNum1(generateRandomInt(1, 9));
          setCaptchaNum2(generateRandomInt(1, 9));
          setCaptchaAnswer('');
      }
  };

  const validateStep2 = (): boolean => {
      const errors: string[] = [];
      if (!formData.gender) errors.push("Sex/Gender is mandatory.");
      if (!formData.age) errors.push("Estimated Age is mandatory.");
      if (!formData.height) errors.push("Estimated Height is mandatory.");
      if (!formData.build) errors.push("Build is mandatory.");
      if (!formData.hair) errors.push("Hair details are mandatory.");
      if (!formData.facialDetails) errors.push("Face Details are mandatory.");
      if (!formData.clothingOuterwear || !formData.clothingTop || !formData.clothingPants || !formData.clothingShoes) {
          errors.push("Complete clothing description (Outerwear, Top, Pants, Shoes) is mandatory.");
      }

      setValidationErrors(errors);
      return errors.length === 0;
  };

  const handleStep2Next = () => {
      if (validateStep2()) {
          setValidationErrors([]);
          setStep(3);
      } else {
        window.scrollTo(0, 0);
      }
  };

  const validateStep3 = (): boolean => {
      const errors: string[] = [];
      if (!formData.pincode || formData.pincode.length !== 6) errors.push("Valid 6-digit Pincode is mandatory.");
      if (!formData.incidentDate) errors.push("Date of Event is mandatory.");
      
      // New Mandatory Checks
      if (!formData.incidentTime) errors.push("Time of Event is mandatory.");
      if (!formData.lighting) errors.push("Lighting condition is mandatory.");
      if (!formData.weather) errors.push("Weather condition is mandatory.");
      
      if (countWords(formData.environmentalConditions) < 30) {
          errors.push(`Environmental Conditions must be at least 30 words. Current: ${countWords(formData.environmentalConditions)}`);
      }
      if (countWords(formData.fullDescription) < 30) {
          errors.push(`Full Description must be at least 30 words. Current: ${countWords(formData.fullDescription)}`);
      }

      if (!landmarkPhoto) {
          errors.push("Location Photo is mandatory.");
      }

      setValidationErrors(errors);
      return errors.length === 0;
  };

  const handleStep3Next = () => {
      if (validateStep3()) {
          setValidationErrors([]);
          setStep(4);
      } else {
        window.scrollTo(0, 0);
      }
  };

  const handleGetLocation = useCallback(() => {
    setLocationStatus('Fetching...');
    navigator.geolocation.getCurrentPosition(
      pos => {
        setGps({ 
            latitude: pos.coords.latitude, 
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            timestamp: pos.timestamp
        });
        setLocationStatus(`Locked: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
      },
      () => setLocationStatus('GPS Failed'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  useEffect(() => {
    const fetchPincodeData = async () => {
      if (formData.pincode.length !== 6) {
          setPincodeStatus('idle');
          return;
      }
      setPincodeStatus('loading');
      try {
        const response = await fetch(`https://api.postalpincode.in/pincode/${formData.pincode}`);
        const data = await response.json();
        if (data && data[0]?.Status === 'Success') {
          const postOffice = data[0].PostOffice[0];
          setFormData(prev => ({ ...prev, state: postOffice.State, city: postOffice.District }));
          setPincodeStatus('success');
        } else {
          setPincodeStatus('error');
        }
      } catch (error) {
        setPincodeStatus('error');
      }
    };
    const timer = setTimeout(() => fetchPincodeData(), 500);
    return () => clearTimeout(timer);
  }, [formData.pincode]);

  const handleVerificationSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setVerificationError('');
      
      if (verificationMethod === 'otp') {
          if (!otpSent) {
              // STRICT INDIAN PHONE VALIDATION
              if (!isValidIndianMobile(formData.reporterPhone)) {
                  setVerificationError("Invalid Indian Mobile Number. Must be 10 digits and start with 6-9.");
                  return;
              }
              
              const result = sendOtp(formData.reporterPhone, deviceFingerprint, ipAddress || 'N/A');
              
              if (result.success && result.otp) {
                  setOtpSent(true);
                  alert(`[DEV MODE] OTP for ${formData.reporterPhone}: ${result.otp}. Or use Master OTP: 123456`);
              } else {
                  setVerificationError(result.message || "Failed to send OTP.");
              }
          } else {
              const result = verifyOtp(formData.reporterPhone, otp, deviceFingerprint, ipAddress || 'N/A');
              
              if (result.success) {
                  const tier = 'Tier 2';
                  const encryptedPhone = encryptData(formData.reporterPhone);
                  const rId = { tier, phoneHash: hashData(formData.reporterPhone), name: sanitizeInput(formData.reporterName), phone: encryptedPhone };
                  
                  // Trigger Consent Flow before final submission
                  setPendingReporterId(rId);
                  setShowConsent(true);
              } else {
                  setVerificationError(result.message || "Invalid OTP.");
              }
          }
      } else {
          const val = parseInt(anonCaptchaAnswer, 10);
          if (!isNaN(val) && val === anonNum1 + anonNum2) {
              // Trigger Consent Flow before final submission
              setPendingReporterId({ tier: 'Tier 3' });
              setShowConsent(true);
          } else {
              setVerificationError("Incorrect answer.");
              // Refresh on failure
              setAnonNum1(generateRandomInt(1, 9));
              setAnonNum2(generateRandomInt(1, 9));
              setAnonCaptchaAnswer('');
          }
      }
  };

  const onConsentGiven = async (consent: ConsentRecord) => {
      setShowConsent(false);
      await submitFinalReport(pendingReporterId, consent);
  };
  
  const handleStartNewReport = () => {
      // Reset all form state
      setFormData({
          ...initialFormData,
          incidentDate: new Date().toISOString().split('T')[0]
      });
      setReportType(null);
      setStep(1);
      
      // Reset Captcha
      setCaptchaNum1(generateRandomInt(1, 9));
      setCaptchaNum2(generateRandomInt(1, 9));
      setCaptchaAnswer('');
      setCaptchaError('');
      
      // Reset Auth/Verification
      setVerificationMethod('otp');
      setOtp('');
      setOtpSent(false);
      setAnonNum1(generateRandomInt(1, 9));
      setAnonNum2(generateRandomInt(1, 9));
      setAnonCaptchaAnswer('');
      setVerificationError('');
      
      // Reset Files
      setLandmarkPhoto(null);
      setEvidencePhotos([]);
      setAudioBlob(null);
      setEnvAudioBlob(null);
      
      // Reset Location
      setGps(null);
      setLocationStatus('Not Fetched');
      setPincodeStatus('idle');
      
      // Reset Submission
      setIsSubmitting(false);
      setSubmissionStatus('idle');
      setSubmittedLink('');
      setSubmittedCaseId('');
      setFinalReportData(null);
      
      setShowConsent(false);
      setPendingReporterId(null);
      setValidationErrors([]);

      localStorage.removeItem('ngo_report_draft');
      window.scrollTo(0, 0);
  };

  const submitFinalReport = async (reporterId: any, consent: ConsentRecord) => {
      setIsSubmitting(true);
      try {
          // Gather detailed browser metadata (Async Fingerprinting)
          const browserMetadata = await getDetailedBrowserMetadata();

          // Convert files to serializable Base64 EvidenceFile objects with Forensics
          const landmarkPhotoHashed = landmarkPhoto ? await processFile(landmarkPhoto) : null;
          
          const evidencePhotosHashed = await Promise.all(
            evidencePhotos.map(file => processFile(file))
          );
          
          const audioHashed = audioBlob ? await processFile(audioBlob, 'audio_description.webm') : null;
          const envAudioHashed = envAudioBlob ? await processFile(envAudioBlob, 'audio_env.webm') : null;

          let riskFactors = HIGH_RISK_PINCODES.includes(formData.pincode) ? ["High-risk location"] : [];
          
          const allText = (formData.fullDescription + " " + formData.sequenceOfEvents + " " + formData.environmentalConditions).toLowerCase();
          const foundKeywords = CRITICAL_KEYWORDS.filter(kw => allText.includes(kw));
          let priority: 'LOW' | 'HIGH' = 'LOW';
          let credibility = 50;

          if (foundKeywords.length > 0) {
              priority = 'HIGH';
              riskFactors.push(`Critical Keywords: ${foundKeywords.join(', ')}`);
              credibility += 20;
              
              logSecurityEvent('critical_report_alert', {
                  keywords: foundKeywords,
                  pincode: formData.pincode
              }, 'high', ipAddress || 'N/A');
          }

          if (formData.reporterPhone) credibility += 10;
          if (gps) credibility += 10;
          if (evidencePhotos.length > 0) credibility += 10;
          if (verificationMethod === 'anonymous') credibility -= 15;
          
          const caseId = generateCaseId();
          
          const reportDataString = JSON.stringify({
              reporter: reporterId,
              suspect: formData.name + formData.age + formData.gender,
              incident: formData.fullDescription + formData.incidentDate,
              location: formData.pincode + formData.city
          });
          
          // Generate Report Hash (Immutable ID)
          const reportHash = hashData(reportDataString + new Date().toISOString() + deviceFingerprint);
          
          // Generate Digital Signature of the entire report payload (Court Admissibility)
          const digitalSignature = generateDigitalSignature(reportHash + deviceFingerprint + consent.timestamp);
          
          const uniqueLink = `${window.location.origin}?hash=${reportHash}`;
          setSubmittedLink(uniqueLink);
          setSubmittedCaseId(caseId);

          const finalReport: ReportData = {
              caseId,
              reportHash,
              reportType: reportType!,
              priority,
              credibilityScore: credibility, 
              submissionTimestamp: new Date().toISOString(),
              reporter: {
                  ...reporterId,
                  deviceFingerprint,
                  ipAddress: ipAddress || 'N/A',
                  browserMetadata: browserMetadata, // Use detailed metadata
              },
              suspect: {
                  name: sanitizeInput(formData.name),
                  fathersName: sanitizeInput(formData.fathersName),
                  age: sanitizeInput(formData.age), 
                  gender: formData.gender as any, 
                  race: sanitizeInput(formData.race),
                  height: sanitizeInput(formData.height), 
                  weight: formData.weight,
                  weightDetails: sanitizeInput(formData.weightDetails), 
                  build: formData.build,
                  hair: sanitizeInput(formData.hair),
                  facialHair: sanitizeInput(formData.facialHair),
                  eyeColor: sanitizeInput(formData.eyeColor), 
                  skinColor: sanitizeInput(formData.skinColor),
                  facialDetails: sanitizeInput(formData.facialDetails), 
                  tattoos: sanitizeInput(formData.tattoos), 
                  mannerisms: sanitizeInput(formData.mannerisms), 
                  voice: sanitizeInput(formData.voice),
                  clothingOuterwear: sanitizeInput(formData.clothingOuterwear), 
                  clothingTop: sanitizeInput(formData.clothingTop), 
                  clothingPants: sanitizeInput(formData.clothingPants),
                  clothingShoes: sanitizeInput(formData.clothingShoes), 
                  clothingAccessories: sanitizeInput(formData.clothingAccessories),
                  vehicleType: formData.vehicleType, 
                  vehicleModel: sanitizeInput(formData.vehicleModel), 
                  vehicleCondition: sanitizeInput(formData.vehicleCondition),
                  vehiclePlate: sanitizeInput(formData.vehiclePlate),
                  vehicleDirection: sanitizeInput(formData.vehicleDirection),
                  behaviors: formData.behaviors, 
                  behaviorDetails: sanitizeInput(formData.behaviorDetails)
              },
              incident: {
                  date: formData.incidentDate,
                  time: formData.incidentTime,
                  lighting: formData.lighting,
                  weather: formData.weather,
                  environmentalConditions: sanitizeInput(formData.environmentalConditions),
                  environmentalAudio: envAudioHashed,
                  sequenceOfEvents: sanitizeInput(formData.sequenceOfEvents),
                  wordsSpoken: sanitizeInput(formData.wordsSpoken),
                  directionOfMovement: sanitizeInput(formData.directionOfMovement),
                  cctvNearby: formData.cctvNearby,
                  cctvDetails: sanitizeInput(formData.cctvDetails),
                  previousSightings: formData.previousSightings,
                  previousSightingsDetails: sanitizeInput(formData.previousSightingsDetails),
                  fullDescription: sanitizeInput(formData.fullDescription),
                  audioEvidence: audioHashed
              },
              location: {
                  autoGps: gps,
                  state: formData.state, city: formData.city, pincode: formData.pincode,
                  manualAddress: sanitizeInput(formData.manualAddress), 
                  landmark: sanitizeInput(formData.landmark),
                  landmarkPhoto: landmarkPhotoHashed
              },
              evidencePhotos: evidencePhotosHashed,
              riskFactors,
              triageStatus: 'Pending',
              reportStatus: 'Pending',
              consent,
              digitalSignature
          };
          
          setFinalReportData(finalReport);
          onReportSubmit(finalReport);
          localStorage.removeItem('ngo_report_draft');
          setSubmissionStatus('success');
          trackFunnelStep(5); // 5 = Submitted
          setStep(5); // Move to confirmation step

          logSecurityEvent('report_submitted', {
              caseId,
              reportHash,
              type: reportType
          }, 'low', ipAddress || 'N/A');

      } catch (e) {
          console.error(e);
          setSubmissionStatus('error');
      } finally {
          setIsSubmitting(false);
      }
  };

  return (
    <div className="max-w-4xl mx-auto font-sans">
        {showConsent && (
            <ConsentModal onAgree={onConsentGiven} onCancel={() => setShowConsent(false)} />
        )}

        {step > 1 && <Stepper currentStep={step} />}

        {step === 1 && (
            <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-md">
                <h2 className="text-xl font-semibold mb-6 text-gray-800 dark:text-white border-b pb-2">{t('selectReportType')}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                    <button 
                        type="button" 
                        onClick={() => setReportType('Illegal Immigrant')}
                        className={`p-4 border-2 rounded-lg text-center transition-all ${reportType === 'Illegal Immigrant' ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-200 hover:border-brand-300 text-gray-600'}`}
                    >
                        <div className="text-lg font-bold">{t('illegalImmigrant')}</div>
                        <div className="text-sm opacity-80">{t('illegalImmigrantDesc')}</div>
                    </button>
                    <button 
                        type="button" 
                        onClick={() => setReportType('Suspicious Person')}
                        className={`p-4 border-2 rounded-lg text-center transition-all ${reportType === 'Suspicious Person' ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-200 hover:border-brand-300 text-gray-600'}`}
                    >
                        <div className="text-lg font-bold">{t('suspiciousPerson')}</div>
                        <div className="text-sm opacity-80">{t('suspiciousPersonDesc')}</div>
                    </button>
                </div>

                <div className="border-t pt-6">
                    <form onSubmit={handleStep1Verify}>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            {t('securityCheck')}: {captchaNum1} + {captchaNum2} = ?
                        </label>
                        <div className="flex gap-3">
                            <input 
                                type="number" 
                                value={captchaAnswer}
                                onChange={(e) => setCaptchaAnswer(e.target.value)}
                                className="w-32 rounded-md border-gray-300 shadow-sm focus:border-brand-500 focus:ring-brand-500 px-3 py-2 border bg-white text-gray-900"
                                placeholder="Answer"
                                required
                            />
                            <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 font-medium shadow-sm">
                                {t('verifyContinue')} &rarr;
                            </button>
                        </div>
                        <p className="text-xs text-gray-500 mt-2">This helps us prevent spam</p>
                        {captchaError && <p className="text-orange-600 text-sm mt-2">{captchaError}</p>}
                    </form>
                </div>
            </div>
        )}

        {step === 2 && (
            <div className="space-y-6">
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                     <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 pb-2">{t('suspectDetails')}</h3>
                     
                     <div className="mb-6">
                        <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('basicInfo')}</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                             <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('name')}</label><input name="name" value={formData.name} onChange={handleInputChange} className={inputClass} placeholder="Example: Rohit or Don't know" /></div>
                             <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('sex')} <span className="text-orange-500">*</span></label>
                                <select name="gender" value={formData.gender} onChange={handleInputChange} className={inputClass}>
                                    <option value="">{t('select')}</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option>
                                </select>
                             </div>
                             <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('race')}</label><input name="race" value={formData.race} onChange={handleInputChange} className={inputClass} placeholder="Example: North Indian / South Indian / Nepali / Not sure" /></div>
                             <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('fathersName')}</label><input name="fathersName" value={formData.fathersName} onChange={handleInputChange} className={inputClass} placeholder="Example: Suresh Singh or Don't know" /></div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('age')} <span className="text-orange-500">*</span></label><input name="age" value={formData.age} onChange={handleInputChange} className={inputClass} placeholder="Example: Around 25 years, Early 30s, Around 40" /></div>
                             <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('height')} <span className="text-orange-500">*</span></label><select name="height" value={formData.height} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option><option>Short</option><option>Average</option><option>Tall</option><option>Very Tall</option></select></div>
                             <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('weight')}</label><select name="weight" value={formData.weight} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option>{WEIGHT_RANGES.map(w=><option key={w}>{w}</option>)}</select></div>
                             <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('weightDetails')}</label><input name="weightDetails" value={formData.weightDetails} onChange={handleInputChange} className={inputClass} placeholder="Example: Average build, maybe 70 kg" /></div>
                             <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('build')} <span className="text-orange-500">*</span></label><select name="build" value={formData.build} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option>{BUILD_TYPES.map(b=><option key={b}>{b}</option>)}</select></div>
                        </div>
                     </div>

                     <div className="mb-6">
                        <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('distinctiveFeatures')}</h4>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('hair')} <span className="text-orange-500">*</span></label><input name="hair" value={formData.hair} onChange={handleInputChange} className={inputClass} placeholder="Example: Black short hair / Brown long hair / Bald" /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('facialHair')}</label><select name="facialHair" value={formData.facialHair} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option>{FACIAL_HAIR_TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('eyes')}</label><input name="eyeColor" value={formData.eyeColor} onChange={handleInputChange} className={inputClass} placeholder="Example: Brown eyes / Wore black glasses / Not sure" /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('skinColor')}</label><select name="skinColor" value={formData.skinColor} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option>{SKIN_COLORS.map(c=><option key={c}>{c}</option>)}</select></div>
                            
                            <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('faceDetails')} <span className="text-orange-500">*</span></label><input name="facialDetails" value={formData.facialDetails} onChange={handleInputChange} className={inputClass} placeholder="Example: Scar on right cheek, Pimple marks, Long nose" /></div>
                            <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('tattoos')}</label><input name="tattoos" value={formData.tattoos} onChange={handleInputChange} className={inputClass} placeholder="Example: Tattoo on left hand, Ear piercing, None seen" /></div>
                            <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('mannerisms')}</label><input name="mannerisms" value={formData.mannerisms} onChange={handleInputChange} className={inputClass} placeholder="Example: Walks with limp, Shakes hands a lot, Hunched back" /></div>
                            <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('voice')}</label><input name="voice" value={formData.voice} onChange={handleInputChange} className={inputClass} placeholder="Example: Deep voice, Spoke fast, Gujarati accent, Stammered" /></div>
                         </div>
                     </div>
                     
                     <div className="mb-6">
                        <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('clothing')}</h4>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('outerwear')} <span className="text-orange-500">*</span></label><input name="clothingOuterwear" value={formData.clothingOuterwear} onChange={handleInputChange} className={inputClass} placeholder="Example: Black hoodie / Blue jacket / None" /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('top')} <span className="text-orange-500">*</span></label><input name="clothingTop" value={formData.clothingTop} onChange={handleInputChange} className={inputClass} placeholder="Example: Red t-shirt / White shirt" /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('pants')} <span className="text-orange-500">*</span></label><input name="clothingPants" value={formData.clothingPants} onChange={handleInputChange} className={inputClass} placeholder="Example: Blue jeans / Black trousers" /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('shoes')} <span className="text-orange-500">*</span></label><input name="clothingShoes" value={formData.clothingShoes} onChange={handleInputChange} className={inputClass} placeholder="Example: White sneakers / Black boots / Chappal" /></div>
                            <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('accessories')}</label><input name="clothingAccessories" value={formData.clothingAccessories} onChange={handleInputChange} className={inputClass} placeholder="Example: Cap, Watch, Ring, Bag" /></div>
                         </div>
                     </div>

                     <div className="mb-6">
                        <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('vehicleInfo')}</h4>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('vehicleType')}</label><select name="vehicleType" value={formData.vehicleType} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option>{VEHICLE_TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('vehicleModel')}</label><input name="vehicleModel" value={formData.vehicleModel} onChange={handleInputChange} className={inputClass} placeholder="Example: White Swift Dzire / Black Pulsar" /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('vehicleCondition')}</label><input name="vehicleCondition" value={formData.vehicleCondition} onChange={handleInputChange} className={inputClass} placeholder="Example: Old and rusty / Brand new / Dented" /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('licensePlate')}</label><input name="vehiclePlate" value={formData.vehiclePlate} onChange={handleInputChange} className={inputClass} placeholder="Example: MH 12 AB 1234" /></div>
                            <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('directionTravel')}</label><input name="vehicleDirection" value={formData.vehicleDirection} onChange={handleInputChange} className={inputClass} placeholder="Example: Heading towards Mumbai highway" /></div>
                         </div>
                     </div>

                     <div>
                        <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('behaviorSection')}</h4>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{t('behaviorLabel')}</label>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-4">
                            {SUSPECT_BEHAVIORS.map(b => (
                                <label key={b} className="flex items-center space-x-2">
                                    <input type="checkbox" value={b} checked={formData.behaviors.includes(b)} onChange={handleCheckboxChange} className="rounded text-brand-600 focus:ring-brand-500" />
                                    <span className="text-sm text-gray-700 dark:text-gray-300">{b}</span>
                                </label>
                            ))}
                        </div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('behaviorDetails')}</label>
                        <textarea name="behaviorDetails" value={formData.behaviorDetails} onChange={handleInputChange} rows={2} className={inputClass} placeholder="Describe anything else about their behavior..." />
                     </div>
                </div>

                {validationErrors.length > 0 && (
                    <div className="bg-orange-50 border-l-4 border-orange-500 p-4">
                        <div className="flex">
                            <div className="ml-3">
                                <p className="text-sm text-orange-800">
                                    Please correct the following errors:
                                </p>
                                <ul className="list-disc pl-5 mt-2 text-sm text-orange-700">
                                    {validationErrors.map((err, idx) => <li key={idx}>{err}</li>)}
                                </ul>
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex justify-between">
                    <button type="button" onClick={() => setStep(1)} className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-700">{t('back')}</button>
                    <button type="button" onClick={handleStep2Next} className="px-4 py-2 bg-brand-600 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-brand-700">{t('next')}</button>
                </div>
            </div>
        )}

        {step === 3 && (
             <div className="space-y-6">
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 pb-2">{t('locIncidentDetails')}</h3>

                    <div className="mb-6">
                        <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('incidentLoc')}</h4>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('pincode')} <span className="text-orange-500">*</span></label>
                                <div className="relative">
                                    <input name="pincode" value={formData.pincode} onChange={handleInputChange} maxLength={6} className={inputClass} placeholder="411001" />
                                    {pincodeStatus === 'loading' && <span className="absolute right-2 top-2 text-xs text-gray-400">Loading...</span>}
                                    {pincodeStatus === 'success' && <span className="absolute right-2 top-2 text-green-500">✓</span>}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('state')}</label><input readOnly value={formData.state} className="w-full rounded-md border border-gray-300 bg-gray-100 px-3 py-2 text-gray-500" /></div>
                                <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('city')}</label><input readOnly value={formData.city} className="w-full rounded-md border border-gray-300 bg-gray-100 px-3 py-2 text-gray-500" /></div>
                            </div>
                            <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('exactLoc')}</label><input name="manualAddress" value={formData.manualAddress} onChange={handleInputChange} className={inputClass} placeholder="Street name, Shop number, etc." /></div>
                            <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('landmark')}</label><input name="landmark" value={formData.landmark} onChange={handleInputChange} className={inputClass} placeholder="Near Ganesh Temple, Behind Bus Stop" /></div>
                        </div>

                        <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded border border-blue-100 dark:border-blue-800 mb-4">
                             <div className="flex justify-between items-center mb-2">
                                 <span className="text-sm font-bold text-blue-800 dark:text-blue-300">GPS Coordinates</span>
                                 <button type="button" onClick={handleGetLocation} className="text-xs bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700">{t('refreshGps')}</button>
                             </div>
                             <p className="text-sm text-gray-600 dark:text-gray-400 font-mono">{locationStatus}</p>
                             {isGeoBlocked && <p className="text-xs text-orange-500 mt-1">Warning: You appear to be outside India.</p>}
                        </div>
                    </div>

                    <div className="mb-6">
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('dateOfEvent')} <span className="text-orange-500">*</span></label><input type="date" name="incidentDate" value={formData.incidentDate} onChange={handleInputChange} className={inputClass} /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('timeOfEvent')} <span className="text-orange-500">*</span></label><input type="time" name="incidentTime" value={formData.incidentTime} onChange={handleInputChange} className={inputClass} /></div>
                         </div>
                    </div>

                    <div className="mb-6">
                        <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('envConditions')}</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('lighting')} <span className="text-orange-500">*</span></label><select name="lighting" value={formData.lighting} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option>{LIGHTING_CONDITIONS.map(c=><option key={c}>{c}</option>)}</select></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('weather')} <span className="text-orange-500">*</span></label><select name="weather" value={formData.weather} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option>{WEATHER_CONDITIONS.map(c=><option key={c}>{c}</option>)}</select></div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('whatYouSawEnv')} (Min 30 words) <span className="text-orange-500">*</span></label>
                            <textarea name="environmentalConditions" value={formData.environmentalConditions} onChange={handleInputChange} rows={3} className={inputClass} placeholder="Describe the area, crowd, noise, visibility..." />
                            <div className="mt-2"><AudioRecorder onAudioRecorded={setEnvAudioBlob} label={t('recordAudio')} /></div>
                        </div>
                    </div>

                    <div className="mb-6">
                        <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('whatYouSawStep')}</h4>
                        <div className="space-y-4">
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('seqOfEvents')}</label><textarea name="sequenceOfEvents" value={formData.sequenceOfEvents} onChange={handleInputChange} rows={3} className={inputClass} placeholder="First I saw..., Then they did..." /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('wordsSpoken')}</label><textarea name="wordsSpoken" value={formData.wordsSpoken} onChange={handleInputChange} rows={2} className={inputClass} placeholder="Exact words if heard..." /></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('dirMovement')}</label><input name="directionOfMovement" value={formData.directionOfMovement} onChange={handleInputChange} className={inputClass} placeholder="Ran towards north / Walked into shop" /></div>
                        </div>
                    </div>
                    
                    <div className="mb-6">
                         <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('additionalInfo')}</h4>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('cctvNearby')}</label><select name="cctvNearby" value={formData.cctvNearby} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option><option>Yes</option><option>No</option><option>Not sure</option></select></div>
                            <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('prevSightings')}</label><select name="previousSightings" value={formData.previousSightings} onChange={handleInputChange} className={inputClass}><option value="">{t('select')}</option><option>Yes</option><option>No</option><option>Not sure</option></select></div>
                             <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Details (if Yes)</label><input name="cctvDetails" value={formData.cctvDetails} onChange={handleInputChange} className={inputClass} placeholder="Camera on pole / Seen yesterday at market" /></div>
                         </div>
                    </div>

                    <div className="mb-6">
                        <h4 className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-4 border-b dark:border-gray-600 pb-1">{t('photoEvidence')}</h4>
                        <StyledFileInput label={t('locPhoto')} subLabel="Photo of the area/landmark (Required)" onChange={(files) => files && setLandmarkPhoto(files[0])} required />
                        <StyledFileInput label={t('suspectPhoto')} subLabel="Photo of suspect/vehicle (Optional)" onChange={(files) => files && setEvidencePhotos(Array.from(files))} multiple />
                        
                        <div className="mt-4">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('fullDesc')} (Min 30 words) <span className="text-orange-500">*</span></label>
                            <p className="text-xs text-gray-500 mb-1">{t('inYourWords')}</p>
                            <textarea name="fullDescription" value={formData.fullDescription} onChange={handleInputChange} rows={5} className={inputClass} />
                            <div className="mt-2"><AudioRecorder onAudioRecorded={setAudioBlob} label={t('recordAudio')} /></div>
                        </div>
                    </div>
                 </div>
                 
                 {validationErrors.length > 0 && (
                    <div className="bg-orange-50 border-l-4 border-orange-500 p-4">
                        <div className="flex">
                            <div className="ml-3">
                                <p className="text-sm text-orange-800">Please correct the following errors:</p>
                                <ul className="list-disc pl-5 mt-2 text-sm text-orange-700">
                                    {validationErrors.map((err, idx) => <li key={idx}>{err}</li>)}
                                </ul>
                            </div>
                        </div>
                    </div>
                )}

                 <div className="flex justify-between">
                    <button type="button" onClick={() => setStep(2)} className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-700">{t('back')}</button>
                    <button type="button" onClick={handleStep3Next} className="px-4 py-2 bg-brand-600 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-brand-700">{t('reviewSubmit')}</button>
                </div>
             </div>
        )}

        {step === 4 && (
             <div className="space-y-6">
                 <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                     <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 border-b pb-4">Review & Verify</h3>
                     <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Please review every detail below. All fields are displayed, even if empty.</p>
                     
                     {/* Detailed Review Sections */}
                     <div className="space-y-6">
                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Report Summary</h4>
                             <ReviewRow label="Report Type" value={reportType || '-'} />
                         </div>

                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Suspect Basic Info</h4>
                             <ReviewRow label="Name" value={formData.name} />
                             <ReviewRow label="Father's Name" value={formData.fathersName} />
                             <ReviewRow label="Sex / Gender" value={formData.gender} />
                             <ReviewRow label="Race" value={formData.race} />
                             <ReviewRow label="Age" value={formData.age} />
                             <ReviewRow label="Height" value={formData.height} />
                             <ReviewRow label="Weight" value={formData.weight} />
                             <ReviewRow label="Weight Details" value={formData.weightDetails} />
                             <ReviewRow label="Body Build" value={formData.build} />
                         </div>

                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Physical Features</h4>
                             <ReviewRow label="Hair" value={formData.hair} />
                             <ReviewRow label="Facial Hair" value={formData.facialHair} />
                             <ReviewRow label="Eye Color" value={formData.eyeColor} />
                             <ReviewRow label="Skin Color" value={formData.skinColor} />
                             <ReviewRow label="Face Details" value={formData.facialDetails} />
                             <ReviewRow label="Tattoos / Marks" value={formData.tattoos} />
                             <ReviewRow label="Mannerisms" value={formData.mannerisms} />
                             <ReviewRow label="Voice / Accent" value={formData.voice} />
                         </div>

                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Clothing & Accessories</h4>
                             <ReviewRow label="Outerwear" value={formData.clothingOuterwear} />
                             <ReviewRow label="Top / Shirt" value={formData.clothingTop} />
                             <ReviewRow label="Pants / Bottom" value={formData.clothingPants} />
                             <ReviewRow label="Shoes" value={formData.clothingShoes} />
                             <ReviewRow label="Accessories" value={formData.clothingAccessories} />
                         </div>

                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Vehicle Information</h4>
                             <ReviewRow label="Vehicle Type" value={formData.vehicleType} />
                             <ReviewRow label="Make / Model" value={formData.vehicleModel} />
                             <ReviewRow label="Condition" value={formData.vehicleCondition} />
                             <ReviewRow label="License Plate" value={formData.vehiclePlate} />
                             <ReviewRow label="Direction of Travel" value={formData.vehicleDirection} />
                         </div>

                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Behavior</h4>
                             <ReviewRow label="Behaviors Observed" value={formData.behaviors.join(', ')} />
                             <ReviewRow label="Behavior Details" value={formData.behaviorDetails} />
                         </div>

                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Incident Location</h4>
                             <ReviewRow label="Pincode" value={formData.pincode} />
                             <ReviewRow label="State" value={formData.state} />
                             <ReviewRow label="City" value={formData.city} />
                             <ReviewRow label="Manual Address" value={formData.manualAddress} />
                             <ReviewRow label="Landmark" value={formData.landmark} />
                             <ReviewRow label="GPS Data" value={locationStatus} />
                         </div>

                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Timing & Environment</h4>
                             <ReviewRow label="Date of Event" value={formData.incidentDate} />
                             <ReviewRow label="Time of Event" value={formData.incidentTime} />
                             <ReviewRow label="Lighting" value={formData.lighting} />
                             <ReviewRow label="Weather" value={formData.weather} />
                             <div className="mt-2">
                                 <div className="text-sm font-medium text-gray-500 dark:text-gray-400">Environmental Conditions Description</div>
                                 <div className="text-sm text-gray-900 dark:text-white mt-1 p-2 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-600 whitespace-pre-wrap">{formData.environmentalConditions || '-'}</div>
                             </div>
                         </div>

                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Incident Narrative</h4>
                             <ReviewRow label="Sequence of Events" value={formData.sequenceOfEvents} />
                             <ReviewRow label="Words Spoken" value={formData.wordsSpoken} />
                             <ReviewRow label="Direction of Movement" value={formData.directionOfMovement} />
                             
                             <div className="mt-2">
                                 <div className="text-sm font-medium text-gray-500 dark:text-gray-400">Full Description</div>
                                 <div className="text-sm text-gray-900 dark:text-white mt-1 p-2 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-600 whitespace-pre-wrap">{formData.fullDescription || '-'}</div>
                             </div>
                         </div>

                         <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded border border-gray-200 dark:border-gray-600">
                             <h4 className="text-base font-bold text-brand-600 dark:text-brand-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">Additional Info & Evidence</h4>
                             <ReviewRow label="CCTV Nearby" value={formData.cctvNearby} />
                             <ReviewRow label="CCTV Details" value={formData.cctvDetails} />
                             <ReviewRow label="Previous Sightings" value={formData.previousSightings} />
                             <ReviewRow label="Sightings Details" value={formData.previousSightingsDetails} />
                             
                             <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-600">
                                 <ReviewRow label="Location Photo" value={landmarkPhoto ? landmarkPhoto.name : "Missing (Required)"} />
                                 <ReviewRow label="Suspect Photos" value={`${evidencePhotos.length} files attached`} />
                                 <ReviewRow label="Audio Notes" value={audioBlob || envAudioBlob ? "Attached" : "None"} />
                             </div>
                         </div>
                     </div>

                     {/* Verification Toggle */}
                     <div className="mt-8 pt-6 border-t dark:border-gray-700">
                         <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Select Verification Method</label>
                         <div className="flex flex-col sm:flex-row gap-4">
                             <button 
                                type="button"
                                onClick={() => setVerificationMethod('otp')}
                                className={`flex-1 p-4 rounded-lg border-2 transition-all ${verificationMethod === 'otp' ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/20 text-brand-700 dark:text-brand-300' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'}`}
                             >
                                 <div className="font-bold text-lg mb-1">Verified Reporting</div>
                                 <div className="text-xs opacity-80">Secure OTP Verification</div>
                                 <div className="text-xs mt-2 font-semibold text-green-600 dark:text-green-400">Recommended (Tier 2 Priority)</div>
                             </button>
                             
                             <button 
                                type="button"
                                onClick={() => setVerificationMethod('anonymous')}
                                className={`flex-1 p-4 rounded-lg border-2 transition-all ${verificationMethod === 'anonymous' ? 'border-orange-500 bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'}`}
                             >
                                 <div className="font-bold text-lg mb-1">Anonymous Reporting</div>
                                 <div className="text-xs opacity-80">No Personal Details</div>
                                 <div className="text-xs mt-2 font-semibold text-gray-600 dark:text-gray-400">Lower Priority (Tier 3)</div>
                             </button>
                         </div>
                     </div>

                     <form onSubmit={handleVerificationSubmit} className="space-y-6 border-t dark:border-gray-700 pt-6">
                         
                         {verificationMethod === 'otp' ? (
                            <div className="bg-brand-50 dark:bg-brand-900/10 p-5 rounded border border-brand-100 dark:border-brand-800 animate-fade-in">
                                <h4 className="font-bold text-brand-800 dark:text-brand-200 mb-4">Verify Your Identity</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('phoneNum')} <span className="text-orange-500">*</span></label>
                                        <input type="tel" name="reporterPhone" value={formData.reporterPhone} onChange={handleInputChange} disabled={otpSent} className={inputClass} placeholder="10-digit Mobile Number" required />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('fullName')}</label>
                                        <input type="text" name="reporterName" value={formData.reporterName} onChange={handleInputChange} disabled={otpSent} className={inputClass} placeholder="Your Name" />
                                    </div>
                                </div>
                                
                                {otpSent && (
                                    <div className="mb-4 animate-fade-in">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('enterOtp')} <span className="text-orange-500">*</span></label>
                                        <input type="text" value={otp} onChange={(e) => setOtp(e.target.value)} className="w-32 rounded-md border border-gray-300 px-3 py-2 bg-white text-gray-900 focus:ring-brand-500 focus:border-brand-500" placeholder="XXXXXX" required />
                                        <p className="text-xs text-gray-500 mt-1">OTP sent to {formData.reporterPhone}</p>
                                    </div>
                                )}
                                
                                {verificationError && <p className="text-orange-600 text-sm mb-4 font-bold">{verificationError}</p>}
                                
                                <button type="submit" disabled={isSubmitting} className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 disabled:opacity-50">
                                    {isSubmitting ? 'Processing...' : otpSent ? t('submitReport') : 'Send Verification OTP'}
                                </button>
                            </div>
                         ) : (
                            <div className="bg-orange-50 dark:bg-orange-900/10 p-5 rounded border border-orange-100 dark:border-orange-800 animate-fade-in">
                                <h4 className="font-bold text-orange-800 dark:text-orange-200 mb-2">Anonymous Submission</h4>
                                <p className="text-sm text-orange-700 dark:text-orange-300 mb-4">
                                    Warning: Anonymous reports are harder to verify and may be treated as lower priority.
                                </p>
                                
                                <div className="mb-4">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Human Verification: {anonNum1} + {anonNum2} = ?</label>
                                    <input 
                                        type="number" 
                                        value={anonCaptchaAnswer} 
                                        onChange={(e) => setAnonCaptchaAnswer(e.target.value)} 
                                        className={inputClass}
                                        placeholder="Answer"
                                        required 
                                    />
                                </div>
                                
                                {verificationError && <p className="text-orange-600 text-sm mb-4 font-bold">{verificationError}</p>}

                                <button type="submit" disabled={isSubmitting} className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-orange-600 hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 disabled:opacity-50">
                                    {isSubmitting ? 'Processing...' : 'Submit Anonymously'}
                                </button>
                            </div>
                         )}
                     </form>
                     
                     <div className="mt-4 text-center">
                        <button type="button" onClick={() => setStep(3)} className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">{t('back')}</button>
                     </div>
                 </div>
             </div>
        )}
        
        {step === 5 && finalReportData && (
            <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-lg text-center max-w-2xl mx-auto">
                <div className="flex justify-center mb-6">
                    <div className="bg-green-100 dark:bg-green-900/30 p-4 rounded-full">
                        <CheckCircleIcon className="w-16 h-16 text-green-500" />
                    </div>
                </div>
                
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">{t('reportSubmitted')}</h2>
                <p className="text-gray-600 dark:text-gray-300 mb-8">{t('thankYou')}</p>
                
                <div className="bg-gray-50 dark:bg-gray-700 p-6 rounded-lg border border-gray-200 dark:border-gray-600 mb-8">
                    <div className="text-left space-y-4">
                        <div>
                            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Internal Case ID</p>
                            <p className="text-2xl font-mono font-bold text-brand-700 dark:text-brand-300">{submittedCaseId}</p>
                        </div>

                        <div className="border-t dark:border-gray-600 pt-4">
                             <button 
                                onClick={() => generatePdfReport(finalReportData)} 
                                className="w-full px-6 py-4 bg-gray-800 text-white font-bold rounded-lg hover:bg-gray-700 flex items-center justify-center gap-3 transition-all shadow-sm border border-gray-700"
                             >
                                <span className="text-2xl">📄</span>
                                <div className="text-left">
                                    <div className="text-sm font-normal text-gray-300">Your Copy</div>
                                    <div>Download Report PDF</div>
                                </div>
                             </button>
                             <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
                                Available for both Verified and Anonymous submissions.
                             </p>
                        </div>
                    </div>
                </div>

                {verificationMethod === 'otp' ? (
                    <div className="bg-blue-50 dark:bg-blue-900/20 p-6 rounded-lg border border-blue-100 dark:border-blue-800 mb-8">
                        <div className="flex items-start gap-4 text-left">
                             <div className="bg-white p-2 rounded shadow-sm hidden sm:block" ref={qrRef}></div>
                             <div className="flex-1">
                                 <h3 className="font-bold text-blue-800 dark:text-blue-300 mb-1">Verified Access Link</h3>
                                 <p className="text-sm text-blue-700 dark:text-blue-400 mb-3">
                                     Since you verified your identity, you can track this report later using your phone number.
                                 </p>
                                 <div className="flex items-center gap-2">
                                    <input readOnly value={submittedLink} className="text-xs p-2 border border-blue-200 rounded w-full bg-white text-gray-700" />
                                    <button onClick={() => { navigator.clipboard.writeText(submittedLink); alert("Link Copied!"); }} className="p-2 bg-blue-200 hover:bg-blue-300 rounded text-blue-800">📋</button>
                                 </div>
                             </div>
                        </div>
                    </div>
                ) : (
                    <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg border border-orange-100 dark:border-orange-800 mb-8 text-sm text-orange-800 dark:text-orange-300">
                        <strong>Note on Anonymous Submission:</strong> Because you chose not to verify your identity, we cannot provide a secure tracking link. Please keep the downloaded PDF for your records.
                    </div>
                )}

                <div>
                   <button 
                      type="button"
                      onClick={handleStartNewReport} 
                      className="text-brand-600 font-medium hover:text-brand-800 dark:text-brand-400 dark:hover:text-brand-300"
                   >
                      Start New Report &rarr;
                   </button>
                </div>
            </div>
        )}
    </div>
  );
};

export default ReportForm;
