
import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

interface PageProps {
    type: 'privacy' | 'terms' | 'accessibility' | 'contact';
    onClose: () => void;
}

const StaticPages: React.FC<PageProps> = ({ type, onClose }) => {
    const { t } = useLanguage();

    const getContent = () => {
        switch (type) {
            case 'privacy':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Privacy Policy</h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Effective Date: January 1, 2025</p>
                        
                        <h3 className="text-lg font-bold mt-4">1. Independent Operator</h3>
                        <p>This application is an independent, community-driven initiative. It is <strong>not</strong> owned, operated, or directly affiliated with any government agency or registered Non-Governmental Organization (NGO). It is run by concerned individuals for community awareness.</p>

                        <h3 className="text-lg font-bold mt-4">2. Information Collection</h3>
                        <p>We collect information you voluntarily provide (incident details, locations, photos, audio) to help identify potential safety issues. We also collect basic technical metadata (IP address, device type) to prevent spam and abuse of the system.</p>
                        
                        <h3 className="text-lg font-bold mt-4">3. Data Usage & Sharing</h3>
                        <p>The data collected is used for the purpose of community safety monitoring. We reserve the right to voluntarily share specific reports with local law enforcement or relevant authorities if a report indicates a credible threat to public safety or national security.</p>
                        
                        <h3 className="text-lg font-bold mt-4">4. Data Protection</h3>
                        <p>We employ standard encryption methods to protect the data you submit. However, as this is a private initiative, we cannot guarantee the same level of data sovereignty as government-maintained systems.</p>
                        
                        <h3 className="text-lg font-bold mt-4">5. User Discretion</h3>
                        <p>Submission of data is entirely voluntary. By using this platform, you acknowledge that you are sharing information with a private entity.</p>
                    </div>
                );
            case 'terms':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Terms of Service</h2>
                        
                        <h3 className="text-lg font-bold mt-4">1. Nature of Service</h3>
                        <p>The Suspect Reporting System is a private web application designed for crowdsourcing information regarding suspicious activities. It is provided "as is" without any warranties.</p>
                        
                        <h3 className="text-lg font-bold mt-4">2. User Responsibility</h3>
                        <p>You agree to use this platform responsibly. You must not:</p>
                        <ul className="list-disc list-inside space-y-1">
                            <li>Submit knowingly false or misleading information.</li>
                            <li>Use the platform to harass, defame, or discriminate against any individual or group.</li>
                            <li>Upload illegal content or malware.</li>
                        </ul>
                        
                        <h3 className="text-lg font-bold mt-4">3. Limitation of Liability</h3>
                        <p>The individual operators of this platform are not liable for any damages, legal or otherwise, arising from the use of this service or the information submitted. You remain solely responsible for the content of your reports.</p>
                        
                        <h3 className="text-lg font-bold mt-4">4. Indemnification</h3>
                        <p>You agree to indemnify and hold harmless the operators from any claims resulting from your violation of these terms or local laws.</p>
                    </div>
                );
            case 'accessibility':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Accessibility Statement</h2>
                        <p>We believe in an inclusive internet and are committed to ensuring digital accessibility for people with disabilities.</p>
                        
                        <h3 className="text-lg font-bold mt-4">Our Goals</h3>
                        <p>Although this is a private initiative, we strive to adhere to best practices in web accessibility, including:</p>
                        <ul className="list-disc list-inside space-y-1">
                            <li>Providing sufficient color contrast for readability.</li>
                            <li>Ensuring the site is navigable via keyboard.</li>
                            <li>Supporting screen readers through semantic HTML and ARIA labels.</li>
                            <li>Providing a fully functional Dark Mode for visual comfort.</li>
                        </ul>
                        
                        <h3 className="text-lg font-bold mt-4">Continuous Improvement</h3>
                        <p>We are constantly working to improve the user experience for everyone. If you find any accessibility issues, please let us know via the contact options.</p>
                    </div>
                );
            case 'contact':
                return (
                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Contact Us</h2>
                        
                        <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg border border-orange-100 dark:border-orange-800">
                            <h3 className="text-lg font-bold text-orange-800 dark:text-orange-300">Emergency Warning</h3>
                            <p>This website is NOT monitored 24/7. If you are in immediate danger or witnessing a crime in progress, please contact the police immediately.</p>
                            <p className="text-2xl font-bold mt-2">DIAL 112 or 100</p>
                        </div>

                        <h3 className="text-lg font-bold mt-4">Platform Admin</h3>
                        <p>For technical support, data removal requests, or general inquiries regarding this platform:</p>
                        <p className="font-mono text-blue-600">Email: admin@community-watch.org</p>
                        
                        <h3 className="text-lg font-bold mt-4">Mailing Address</h3>
                        <p>Community Watch Initiative</p>
                        <p>Post Box No. 1205</p>
                        <p>GPO, New Delhi - 110001</p>
                    </div>
                );
            default:
                return null;
        }
    };

    return (
        <div className="fixed inset-0 z-[200] bg-black bg-opacity-90 flex justify-center items-center p-4 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl max-w-2xl w-full p-8 border border-gray-200 dark:border-gray-700 max-h-[90vh] overflow-y-auto relative">
                <button 
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white text-xl font-bold"
                >
                    ✕
                </button>
                <div className="prose dark:prose-invert max-w-none text-gray-800 dark:text-gray-200">
                    {getContent()}
                </div>
                <div className="mt-8 pt-4 border-t dark:border-gray-700 flex justify-end">
                    <button onClick={onClose} className="px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700">Close</button>
                </div>
            </div>
        </div>
    );
};

export default StaticPages;
