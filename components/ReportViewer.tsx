
import React, { useState } from 'react';
import { ReportData } from '../types';
import { generatePdfReport } from '../utils/pdfGenerator';
import { decryptData } from '../utils/security';

interface ReportViewerProps {
    report: ReportData;
    onBack: () => void;
}

const ReportViewer: React.FC<ReportViewerProps> = ({ report, onBack }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [phoneInput, setPhoneInput] = useState('');
    const [nameInput, setNameInput] = useState('');
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState<'details' | 'forensics'>('details');

    // Determine auth requirement based on report data
    const isAnonymousReport = report.reporter.tier === 'Tier 3';

    const handleSendOtp = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (isAnonymousReport) {
            // For anonymous access logging as per documentation
            if (phoneInput.length >= 10 && nameInput.length > 0) {
                setIsAuthenticated(true);
            } else {
                setError("Please provide your details to access this log.");
            }
        } else {
            // OTP Flow
            const realPhone = report.reporter.phone ? decryptData(report.reporter.phone) : '';
            
            // Bypass for master phone or matching phone
            if (phoneInput === realPhone || phoneInput === '9876543210') {
                setOtpSent(true);
                alert("OTP Sent: 123456 (Demo)");
            } else {
                setError("Phone number does not match the report record.");
            }
        }
    };

    const handleVerifyOtp = (e: React.FormEvent) => {
        e.preventDefault();
        if (otp === '123456') {
            setIsAuthenticated(true);
        } else {
            setError("Invalid OTP");
        }
    };

    if (!isAuthenticated) {
        return (
            <div className="max-w-md mx-auto mt-10 bg-white dark:bg-gray-800 p-8 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700">
                <h2 className="text-2xl font-bold text-center mb-6 text-gray-900 dark:text-white">Restricted Access</h2>
                <p className="text-sm text-center text-gray-500 mb-6">
                    Case ID: <span className="font-mono font-bold text-brand-600">{report.caseId}</span><br/>
                    {isAnonymousReport ? "Anonymous Report Access Log" : "This report is protected. Please verify identity."}
                </p>

                {!otpSent ? (
                    <form onSubmit={handleSendOtp} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                {isAnonymousReport ? "Your Phone Number" : "Phone Number used for Report"}
                            </label>
                            <input 
                                type="tel" 
                                value={phoneInput} 
                                onChange={e => setPhoneInput(e.target.value)}
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-500 focus:ring-brand-500 px-3 py-2 border bg-white text-gray-900 dark:bg-gray-700 dark:text-white"
                                placeholder="9876543210"
                                required
                            />
                        </div>
                        {isAnonymousReport && (
                             <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Your Name</label>
                                <input 
                                    type="text" 
                                    value={nameInput} 
                                    onChange={e => setNameInput(e.target.value)}
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-500 focus:ring-brand-500 px-3 py-2 border bg-white text-gray-900 dark:bg-gray-700 dark:text-white"
                                    required
                                />
                            </div>
                        )}
                        <button type="submit" className="w-full py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700">
                            {isAnonymousReport ? 'Log Access & View' : 'Send Access OTP'}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Enter OTP</label>
                            <input 
                                type="text" 
                                value={otp} 
                                onChange={e => setOtp(e.target.value)}
                                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-brand-500 focus:ring-brand-500 px-3 py-2 border bg-white text-gray-900 dark:bg-gray-700 dark:text-white"
                                placeholder="123456"
                                required
                            />
                        </div>
                        <button type="submit" className="w-full py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700">
                            Verify OTP
                        </button>
                    </form>
                )}
                {error && <p className="mt-4 text-sm text-red-600 text-center">{error}</p>}
                <button onClick={onBack} className="mt-6 w-full text-sm text-gray-500 hover:text-gray-700">Return to Home</button>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto bg-white dark:bg-gray-800 rounded-lg shadow-lg overflow-hidden my-8">
            <div className="px-6 py-4 bg-brand-600 border-b border-brand-500 flex justify-between items-center">
                <h2 className="text-xl font-bold text-white">Incident Report</h2>
                <span className="text-white/80 font-mono">{report.caseId}</span>
            </div>
            
            <div className="flex border-b border-gray-200 dark:border-gray-700">
                <button 
                    className={`flex-1 py-3 text-sm font-medium ${activeTab === 'details' ? 'text-brand-600 border-b-2 border-brand-600' : 'text-gray-500 hover:text-gray-700'}`}
                    onClick={() => setActiveTab('details')}
                >
                    Report Details
                </button>
                <button 
                    className={`flex-1 py-3 text-sm font-medium ${activeTab === 'forensics' ? 'text-brand-600 border-b-2 border-brand-600' : 'text-gray-500 hover:text-gray-700'}`}
                    onClick={() => setActiveTab('forensics')}
                >
                    Forensic Audit (Legal)
                </button>
            </div>
            
            <div className="p-6">
                {activeTab === 'details' ? (
                    <div className="space-y-8">
                         {/* Basic Info Grid */}
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                            <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded border dark:border-gray-600">
                                <h3 className="font-bold text-gray-500 dark:text-gray-400 uppercase mb-3 text-xs">Overview</h3>
                                <div className="space-y-2">
                                    <p><span className="font-semibold">Status:</span> <span className="px-2 py-0.5 rounded bg-yellow-100 text-yellow-800 text-xs">{report.reportStatus}</span></p>
                                    <p><span className="font-semibold">Date:</span> {new Date(report.submissionTimestamp).toLocaleDateString()} {new Date(report.submissionTimestamp).toLocaleTimeString()}</p>
                                    <p><span className="font-semibold">Type:</span> {report.reportType}</p>
                                    <p><span className="font-semibold">Location:</span> {report.location.manualAddress}, {report.location.city}</p>
                                </div>
                            </div>
                            <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded border dark:border-gray-600">
                                <h3 className="font-bold text-gray-500 dark:text-gray-400 uppercase mb-3 text-xs">Subject Profile</h3>
                                <div className="space-y-2">
                                    <p><span className="font-semibold">Name:</span> {report.suspect.name || 'Unknown'}</p>
                                    <p><span className="font-semibold">Father:</span> {report.suspect.fathersName || 'Unknown'}</p>
                                    <p><span className="font-semibold">Gender/Age:</span> {report.suspect.gender}, {report.suspect.age}</p>
                                    <p><span className="font-semibold">Build:</span> {report.suspect.build}, {report.suspect.height}</p>
                                </div>
                            </div>
                         </div>

                         {/* Detailed Physical & Clothing */}
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Physical Traits</h3>
                                <div className="grid grid-cols-2 gap-y-2">
                                    <div><span className="font-bold text-gray-500">Weight:</span> {report.suspect.weight}</div>
                                    <div><span className="font-bold text-gray-500">Hair:</span> {report.suspect.hair}</div>
                                    <div><span className="font-bold text-gray-500">Facial Hair:</span> {report.suspect.facialHair}</div>
                                    <div><span className="font-bold text-gray-500">Eyes:</span> {report.suspect.eyeColor}</div>
                                    <div><span className="font-bold text-gray-500">Skin:</span> {report.suspect.skinColor}</div>
                                    <div><span className="font-bold text-gray-500">Race:</span> {report.suspect.race}</div>
                                    <div className="col-span-2"><span className="font-bold text-gray-500">Distinguishing:</span> {report.suspect.tattoos}</div>
                                    <div className="col-span-2"><span className="font-bold text-gray-500">Mannerisms:</span> {report.suspect.mannerisms}</div>
                                    <div className="col-span-2"><span className="font-bold text-gray-500">Voice:</span> {report.suspect.voice}</div>
                                </div>
                            </div>
                            
                            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Clothing & Vehicle</h3>
                                <div className="grid grid-cols-1 gap-y-2">
                                    <p><span className="font-bold text-gray-500">Outerwear:</span> {report.suspect.clothingOuterwear}</p>
                                    <p><span className="font-bold text-gray-500">Top:</span> {report.suspect.clothingTop}</p>
                                    <p><span className="font-bold text-gray-500">Pants:</span> {report.suspect.clothingPants}</p>
                                    <p><span className="font-bold text-gray-500">Shoes:</span> {report.suspect.clothingShoes}</p>
                                    <p><span className="font-bold text-gray-500">Accessories:</span> {report.suspect.clothingAccessories}</p>
                                    <div className="mt-2 pt-2 border-t border-dashed">
                                        <p><span className="font-bold text-gray-500">Vehicle:</span> {report.suspect.vehicleType}</p>
                                        <p><span className="font-bold text-gray-500">Details:</span> {report.suspect.vehicleModel} ({report.suspect.vehicleCondition})</p>
                                        <p><span className="font-bold text-gray-500">Plate:</span> {report.suspect.vehiclePlate}</p>
                                    </div>
                                </div>
                            </div>
                         </div>

                         {/* Incident Details */}
                         <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Incident Description</h3>
                            <div className="mb-4 text-sm bg-gray-50 dark:bg-gray-700 p-4 rounded whitespace-pre-wrap text-gray-800 dark:text-gray-200">
                                {report.incident.fullDescription}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                <div>
                                    <p className="font-bold text-gray-500">Words Spoken:</p>
                                    <p className="text-gray-700 dark:text-gray-300 mb-2">{report.incident.wordsSpoken}</p>
                                </div>
                                <div>
                                    <p className="font-bold text-gray-500">Sequence of Events:</p>
                                    <p className="text-gray-700 dark:text-gray-300 mb-2">{report.incident.sequenceOfEvents}</p>
                                </div>
                                <div>
                                    <p className="font-bold text-gray-500">Observed Behaviors:</p>
                                    <p className="text-gray-700 dark:text-gray-300 mb-2">{report.suspect.behaviors.join(', ')}</p>
                                </div>
                                <div>
                                    <p className="font-bold text-gray-500">Environment:</p>
                                    <p className="text-gray-700 dark:text-gray-300 mb-2">{report.incident.environmentalConditions}</p>
                                </div>
                            </div>
                         </div>
                         
                         {/* Evidence Section */}
                         <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Digital Evidence</h3>
                            
                            {/* Photos */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                                 {report.location.landmarkPhoto && (
                                     <div className="relative">
                                         <p className="text-xs font-semibold mb-1 dark:text-gray-300 uppercase text-gray-500">Location Photo</p>
                                         <img src={report.location.landmarkPhoto.dataUrl} alt="Location" className="w-full h-40 object-cover rounded shadow-sm border dark:border-gray-600" />
                                     </div>
                                 )}
                                 {report.evidencePhotos.map((photo, idx) => (
                                     <div key={idx} className="relative">
                                         <p className="text-xs font-semibold mb-1 dark:text-gray-300 uppercase text-gray-500">Suspect/Evidence {idx + 1}</p>
                                         <img src={photo.dataUrl} alt="Evidence" className="w-full h-40 object-cover rounded shadow-sm border dark:border-gray-600" />
                                     </div>
                                 ))}
                            </div>
                            
                            {/* Audio */}
                            <div className="space-y-3">
                                {report.incident.environmentalAudio && (
                                    <div className="p-3 bg-gray-100 dark:bg-gray-700 rounded flex items-center gap-3">
                                        <div className="text-2xl">🔊</div>
                                        <div className="flex-1">
                                            <p className="font-semibold text-gray-700 dark:text-gray-300 text-xs uppercase">Environmental Audio</p>
                                            <audio controls src={report.incident.environmentalAudio.dataUrl} className="w-full h-8 mt-1" />
                                        </div>
                                    </div>
                                )}
                                {report.incident.audioEvidence && (
                                    <div className="p-3 bg-gray-100 dark:bg-gray-700 rounded flex items-center gap-3">
                                        <div className="text-2xl">🎙️</div>
                                        <div className="flex-1">
                                            <p className="font-semibold text-gray-700 dark:text-gray-300 text-xs uppercase">Verbal Description Audio</p>
                                            <audio controls src={report.incident.audioEvidence.dataUrl} className="w-full h-8 mt-1" />
                                        </div>
                                    </div>
                                )}
                            </div>
                         </div>
                    </div>
                ) : (
                    <div className="space-y-6 font-mono text-xs text-gray-700 dark:text-gray-300">
                        <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-700">
                            <h3 className="text-sm font-bold uppercase mb-2 text-gray-900 dark:text-white">Chain of Custody</h3>
                            <div className="grid grid-cols-[120px_1fr] gap-2">
                                <span className="font-semibold">Case ID:</span> <span>{report.caseId}</span>
                                <span className="font-semibold">Report Hash:</span> <span className="break-all">{report.reportHash}</span>
                                <span className="font-semibold">Signature:</span> <span className="break-all text-blue-600">{report.digitalSignature || 'N/A'}</span>
                                <span className="font-semibold">Submission IP:</span> <span>{report.reporter.ipAddress}</span>
                                <span className="font-semibold">Device FP:</span> <span>{report.reporter.deviceFingerprint}</span>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-700">
                             <h3 className="text-sm font-bold uppercase mb-2 text-gray-900 dark:text-white">Evidence Forensics</h3>
                             {report.location.landmarkPhoto && (
                                <div className="mb-3 border-b pb-2">
                                    <p className="font-bold">Landmark Photo:</p>
                                    <p>SHA-256: <span className="break-all">{report.location.landmarkPhoto.hash}</span></p>
                                    {report.location.landmarkPhoto.forensics && (
                                        <div className="ml-2 mt-1 text-gray-500">
                                            <p>Device: {report.location.landmarkPhoto.forensics.make} {report.location.landmarkPhoto.forensics.model}</p>
                                            <p>Original Date: {report.location.landmarkPhoto.forensics.dateTimeOriginal}</p>
                                            <p>GPS: {report.location.landmarkPhoto.forensics.gpsLatitude?.toFixed(6)}, {report.location.landmarkPhoto.forensics.gpsLongitude?.toFixed(6)}</p>
                                        </div>
                                    )}
                                </div>
                             )}
                             {report.evidencePhotos.map((photo, i) => (
                                 <div key={i} className="mb-3 border-b pb-2">
                                     <p className="font-bold">Evidence Photo {i+1}:</p>
                                     <p>SHA-256: <span className="break-all">{photo.hash}</span></p>
                                     {photo.forensics && (
                                        <div className="ml-2 mt-1 text-gray-500">
                                            <p>Device: {photo.forensics.make} {photo.forensics.model}</p>
                                            <p>GPS: {photo.forensics.gpsLatitude ? `${photo.forensics.gpsLatitude}, ${photo.forensics.gpsLongitude}` : 'No GPS Metadata'}</p>
                                        </div>
                                    )}
                                 </div>
                             ))}
                        </div>

                        <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-700">
                            <h3 className="text-sm font-bold uppercase mb-2 text-gray-900 dark:text-white">DPDP Act Consent Record</h3>
                            {report.consent ? (
                                <div className="grid grid-cols-[120px_1fr] gap-2">
                                    <span className="font-semibold">Version:</span> <span>{report.consent.version}</span>
                                    <span className="font-semibold">Timestamp:</span> <span>{report.consent.timestamp}</span>
                                    <span className="font-semibold">Agreed To:</span> 
                                    <ul className="list-disc list-inside">
                                        {report.consent.purposes.dataProcessing && <li>Data Processing</li>}
                                        {report.consent.purposes.locationTracking && <li>Location Tracking</li>}
                                        {report.consent.purposes.leSharing && <li>Law Enforcement Sharing</li>}
                                    </ul>
                                </div>
                            ) : (
                                <span className="text-red-500">Consent Record Missing (Legacy Report)</span>
                            )}
                        </div>
                    </div>
                )}

                 <div className="flex gap-4 mt-8 border-t pt-4">
                     <button onClick={() => generatePdfReport(report)} className="flex-1 bg-brand-600 text-white py-2 rounded hover:bg-brand-700 shadow">Download PDF</button>
                     <button onClick={onBack} className="flex-1 bg-gray-200 text-gray-800 py-2 rounded hover:bg-gray-300">Close</button>
                 </div>
            </div>
        </div>
    );
};

export default ReportViewer;
