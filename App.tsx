
import React, { useState, useEffect } from 'react';
import ErrorBoundary from './components/ErrorBoundary';
import { setupGlobalErrorHandlers } from './services/errorReporting';
import Header from './components/Header';
import ReportForm from './components/ReportForm';
import Dashboard from './components/Dashboard';
import LoginPage from './components/LoginPage';
import ReportViewer from './components/ReportViewer';
import StaticPages from './components/StaticPages';
import { ReportData, SystemUser } from './types';
import { useLanguage } from './contexts/LanguageContext';
import { userService } from './services/userService';
import { generateMockReports } from './utils/dataSeeder';

type Theme = 'light' | 'dark';
type View = 'form' | 'dashboard' | 'login' | 'viewer';
type InfoPage = 'privacy' | 'terms' | 'accessibility' | 'contact' | null;

// Force a fresh DB load by versioning the key
const DB_KEY = 'submitted_reports_db_v4';

// --- Persistence Layer (Simulating Database) ---
const getStoredReports = (): ReportData[] => {
  try {
    const stored = localStorage.getItem(DB_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // If data exists, use it
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
    
    // --- AUTO-SEEDING LOGIC ---
    // If storage is empty, null, or [] -> Generate 300 reports immediately
    console.log("Database empty or upgraded. Auto-populating 300 test records...");
    const initialData = generateMockReports(300);
    try {
        localStorage.setItem(DB_KEY, JSON.stringify(initialData));
    } catch (e) {
        console.warn("Could not save all 300 reports to LocalStorage (Quota Exceeded?). App will run with in-memory data.");
    }
    return initialData;
  } catch (e) { 
    // Fallback if JSON parse fails
    console.error("Database corrupted. Resetting with fresh test data.");
    const initialData = generateMockReports(300);
    return initialData;
  }
};

const saveReportsToDb = (reports: ReportData[]) => {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(reports));
  } catch (e) {
    console.error("Failed to save to DB", e);
  }
};

const getMaliciousDb = (): Record<string, number> => {
  try {
    const db = localStorage.getItem('maliciousReporterDb');
    return db ? JSON.parse(db) : {};
  } catch (e) {
    return {};
  }
};

const updateMaliciousDb = (reporterId: string) => {
  const db = getMaliciousDb();
  db[reporterId] = (db[reporterId] || 0) + 1;
  localStorage.setItem('maliciousReporterDb', JSON.stringify(db));
};

const LegalDisclaimerModal: React.FC<{ onAccept: () => void }> = ({ onAccept }) => {
  const { t } = useLanguage();
  return (
  <div className="fixed inset-0 z-[100] bg-black/80 flex justify-center items-center p-4 backdrop-blur-sm animate-fade-in">
    <div className="bg-white dark:bg-gray-900 rounded-lg shadow-2xl max-w-xl w-full p-0 border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]">
      <div className="bg-gray-800 p-4 text-white flex items-center gap-3 shadow-lg">
         <div className="p-2 bg-white/10 rounded-full">
             <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
         </div>
         <div>
             <h2 className="text-xl font-bold tracking-wider">{t('legalNotice')}</h2>
             <p className="text-xs text-gray-300 opacity-90">Please read before proceeding</p>
         </div>
      </div>

      <div className="p-6 overflow-y-auto flex-1 prose dark:prose-invert max-w-none">
         <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded border border-blue-100 dark:border-blue-800 mb-6 text-sm">
             <strong className="text-blue-800 dark:text-blue-400 block mb-1">COMMUNITY NOTICE:</strong>
             This is an independent platform. Misuse of this platform to harass individuals or create public panic is prohibited.
         </div>

         <div className="space-y-5 text-sm text-gray-800 dark:text-gray-200">
            <div className="pl-4 border-l-4 border-gray-300 dark:border-gray-600">
                <h4 className="font-bold text-gray-900 dark:text-white mb-1">{t('act1')}</h4>
                <p>{t('act1Desc')}</p>
            </div>
            
            <div className="pl-4 border-l-4 border-gray-300 dark:border-gray-600">
                <h4 className="font-bold text-gray-900 dark:text-white mb-1">{t('act2')}</h4>
                <p>{t('act2Desc')}</p>
            </div>

            <div className="pl-4 border-l-4 border-gray-300 dark:border-gray-600">
                <h4 className="font-bold text-gray-900 dark:text-white mb-1">{t('act3')}</h4>
                <p>{t('act3Desc')}</p>
            </div>
            
            <div className="pl-4 border-l-4 border-gray-300 dark:border-gray-600">
                <h4 className="font-bold text-gray-900 dark:text-white mb-1">{t('act4')}</h4>
                <p>{t('act4Desc')}</p>
            </div>
         </div>
      </div>
      
      <div className="p-6 bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
        <button 
          onClick={onAccept}
          className="w-full py-4 px-4 bg-gradient-to-r from-gray-700 to-gray-900 hover:from-gray-800 hover:to-black text-white font-bold text-lg rounded shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2"
        >
          <span>✅</span> {t('agreeBtn')}
        </button>
      </div>
    </div>
  </div>
  );
};

const App: React.FC = () => {
  const [view, setView] = useState<View>('form');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<SystemUser | null>(null);
  const [reports, setReports] = useState<ReportData[]>(getStoredReports());
  const [showDisclaimer, setShowDisclaimer] = useState(true);
  const [reportToView, setReportToView] = useState<ReportData | null>(null);
  const [infoPage, setInfoPage] = useState<InfoPage>(null);
  
  // Hook for language context to detect changes
  const { language } = useLanguage();

  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      const storedPrefs = window.localStorage.getItem('theme');
      if (storedPrefs) return storedPrefs as Theme;
    }
    return 'light';
  });

  const [isGeoBlocked, setIsGeoBlocked] = useState<boolean | null>(null);
  const [ipAddress, setIpAddress] = useState<string | null>(null);
  const [maliciousReporterDb, setMaliciousReporterDb] = useState(getMaliciousDb());

  // Check for admin session
  useEffect(() => {
    const adminSession = sessionStorage.getItem('admin_session');
    const storedUsername = sessionStorage.getItem('admin_username');
    if (adminSession === 'true' && storedUsername) {
      const user = userService.getUserByUsername(storedUsername);
      if (user) {
        setCurrentUser(user);
        setIsAuthenticated(true);
        setView('dashboard');
      }
    }
  }, []);

  // Re-trigger Disclaimer when Language Changes
  useEffect(() => {
     if (view === 'form') {
        setShowDisclaimer(true);
     }
  }, [language, view]);

  useEffect(() => {
    const checkUrlForReport = () => {
        const urlParams = new URLSearchParams(window.location.search);
        const hash = urlParams.get('hash');
        
        if (hash) {
            const found = reports.find(r => r.reportHash === hash);

            if (found) {
                setReportToView(found);
                setView('viewer');
                setShowDisclaimer(false);
            } else {
                console.log("Report not found for hash:", hash);
            }
        }
    };
    checkUrlForReport();
  }, [reports]);

  useEffect(() => {
    const hasAccepted = sessionStorage.getItem('disclaimerAccepted');
    if (hasAccepted && view !== 'viewer') {
      setShowDisclaimer(false);
    }

    fetch('https://ipapi.co/json/')
      .then(res => res.json())
      .then(data => {
        if (data.country_code !== 'IN') {
          setIsGeoBlocked(true);
        } else {
          setIsGeoBlocked(false);
        }
        setIpAddress(data.ip || 'N/A');
      })
      .catch(() => {
        setIsGeoBlocked(false);
        setIpAddress('N/A');
      });
  }, [view]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const handleAcceptDisclaimer = () => {
    setShowDisclaimer(false);
    sessionStorage.setItem('disclaimerAccepted', 'true');
  };

  const handleAddReport = (report: ReportData) => {
    const updated = [report, ...reports]; // Add new to top
    setReports(updated);
    saveReportsToDb(updated);
  };
  
  const handleUpdateReport = (updatedReport: ReportData) => {
      if (updatedReport.reportStatus === 'False Alarm') {
        const reporterId = updatedReport.reporter.phoneHash || updatedReport.reporter.deviceFingerprint;
        updateMaliciousDb(reporterId);
        setMaliciousReporterDb(getMaliciousDb());
      }

      const updatedReports = reports.map(r => 
          r.caseId === updatedReport.caseId ? updatedReport : r
      );
      setReports(updatedReports);
      saveReportsToDb(updatedReports);
  };

  // Legacy wrapper
  const handleMarkAsFalse = (report: ReportData) => {
      handleUpdateReport({ ...report, reportStatus: 'False Alarm' });
  };

  const handleUserUpdate = (updatedUser: SystemUser) => {
      setCurrentUser(updatedUser);
  };

  const toggleTheme = () => {
    setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
  };
  
  const handleLoginSuccess = (user: SystemUser) => {
      setIsAuthenticated(true);
      setCurrentUser(user);
      sessionStorage.setItem('admin_session', 'true');
      sessionStorage.setItem('admin_username', user.username);
      sessionStorage.setItem('user_role', user.role); 
      setView('dashboard');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setCurrentUser(null);
    sessionStorage.removeItem('admin_session');
    sessionStorage.removeItem('admin_username');
    sessionStorage.removeItem('user_role');
    setView('form');
  };

  const renderContent = () => {
    switch (view) {
      case 'form':
        return <ReportForm 
                  onReportSubmit={handleAddReport} 
                  isGeoBlocked={isGeoBlocked}
                  maliciousReporterDb={maliciousReporterDb}
                  ipAddress={ipAddress}
                />;
      case 'login':
        return <LoginPage onLoginSuccess={handleLoginSuccess} onBack={() => setView('form')} />;
      case 'dashboard':
        return isAuthenticated && currentUser
          ? <Dashboard 
                reports={reports} 
                currentUser={currentUser}
                onMarkAsFalse={handleMarkAsFalse} 
                onUpdateReport={handleUpdateReport}
                onUserUpdate={handleUserUpdate}
            />
          : <LoginPage onLoginSuccess={handleLoginSuccess} onBack={() => setView('form')} />;
      case 'viewer':
        return reportToView 
            ? <ReportViewer report={reportToView} onBack={() => { setReportToView(null); setView('form'); }} />
            : <div className="text-center p-10">Report not found</div>;
      default:
        return <ReportForm 
                  onReportSubmit={handleAddReport} 
                  isGeoBlocked={isGeoBlocked}
                  maliciousReporterDb={maliciousReporterDb}
                  ipAddress={ipAddress}
                />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-800 dark:text-gray-200 font-sans flex flex-col">
      {showDisclaimer && <LegalDisclaimerModal onAccept={handleAcceptDisclaimer} />}
      {infoPage && <StaticPages type={infoPage} onClose={() => setInfoPage(null)} />}
      
      <Header 
        view={view === 'viewer' ? 'form' : view}
        setView={setView} 
        theme={theme} 
        toggleTheme={toggleTheme}
        isAuthenticated={isAuthenticated}
        onLogout={handleLogout}
      />
      
      <main className="container mx-auto px-4 py-8 flex-grow">
        {renderContent()}
      </main>
      
      <footer className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 py-8 mt-auto">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="text-center md:text-left">
              <p className="text-sm text-gray-600 dark:text-gray-400">&copy; {new Date().getFullYear()} Suspect Reporting System. All rights reserved.</p>
              <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">Community-driven safety initiative.</p>
            </div>
            <div className="flex flex-wrap justify-center gap-6 text-sm font-medium text-brand-600 dark:text-brand-400">
              <button onClick={() => setInfoPage('privacy')} className="hover:underline">Privacy Policy</button>
              <button onClick={() => setInfoPage('terms')} className="hover:underline">Terms of Service</button>
              <button onClick={() => setInfoPage('accessibility')} className="hover:underline">Accessibility</button>
              <button onClick={() => setInfoPage('contact')} className="hover:underline">Contact Us</button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
