
import React from 'react';
import { SunIcon } from './icons/SunIcon';
import { MoonIcon } from './icons/MoonIcon';
import { LANGUAGES } from '../constants';
import { useLanguage } from '../contexts/LanguageContext';

const ShieldIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/>
  </svg>
);

interface HeaderProps {
    view: 'form' | 'dashboard' | 'login';
    setView: (view: 'form' | 'dashboard' | 'login') => void;
    theme: 'light' | 'dark';
    toggleTheme: () => void;
    isAuthenticated: boolean;
    onLogout: () => void;
}

const Header: React.FC<HeaderProps> = ({ view, setView, theme, toggleTheme, isAuthenticated, onLogout }) => {
  const { language, setLanguage, t } = useLanguage();

  return (
    <header className="bg-white dark:bg-gray-800 shadow-md sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-0">
        <div className="flex items-center text-center cursor-pointer" onClick={() => setView('form')}>
            <ShieldIcon className="w-8 h-8 sm:w-10 sm:h-10 text-brand-600 mr-3" />
            <div className="text-left">
              <h1 className="text-lg sm:text-2xl font-bold text-brand-700 dark:text-brand-300 leading-tight">{t('appTitle')}</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('appSubtitle')}</p>
            </div>
        </div>
        <div className="flex items-center space-x-3 flex-wrap justify-center sm:justify-end">
             <select 
                value={language} 
                onChange={(e) => setLanguage(e.target.value)}
                className="text-sm border-gray-300 rounded-md text-gray-700 bg-white dark:text-gray-200 dark:bg-gray-700 dark:border-gray-600 focus:ring-brand-500 focus:border-brand-500 py-1"
            >
                {LANGUAGES.map(lang => <option key={lang} value={lang}>{lang}</option>)}
            </select>

            <a 
              href="tel:112"
              className="flex items-center px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold rounded-md animate-pulse"
              title="Call Police Emergency"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
              </svg>
              {t('dial112')}
            </a>
            
            <div className="h-6 w-px bg-gray-300 dark:bg-gray-600 mx-2 hidden sm:block"></div>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-full text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <MoonIcon className="w-5 h-5" /> : <SunIcon className="w-5 h-5" />}
            </button>
            
            {isAuthenticated ? (
               <button 
                  onClick={onLogout}
                  className="px-4 py-2 text-sm font-medium rounded-md text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-300 dark:border-gray-600"
              >
                  {t('logout')}
              </button>
            ) : (
               <button 
                  onClick={() => setView(view === 'form' ? 'login' : 'form')}
                  className="px-4 py-2 text-sm font-medium rounded-md text-white bg-brand-700 hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500"
              >
                  {view === 'form' ? t('ngoLogin') : t('backToForm')}
              </button>
            )}
        </div>
      </div>
    </header>
  );
};

export default Header;
