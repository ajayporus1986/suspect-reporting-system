
import React, { useState, useRef, useEffect } from 'react';
import { ReportData, InternalNote, SystemUser, UserRole } from '../types';
import { generatePdfReport } from '../utils/pdfGenerator';

interface Props {
    report: ReportData;
    currentUser: SystemUser;
    onClose: () => void;
    onUpdate: (updatedReport: ReportData) => void;
}

const ReportTicketModal: React.FC<Props> = ({ report, currentUser, onClose, onUpdate }) => {
    const [activeTab, setActiveTab] = useState<'details' | 'evidence' | 'metadata'>('details');
    const [noteText, setNoteText] = useState('');
    const bottomRef = useRef<HTMLDivElement>(null);

    // Scroll chat to bottom on open/update
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [report.internalNotes]);

    const calculateDuration = () => {
        const start = new Date(report.submissionTimestamp).getTime();
        const end = Date.now(); // If closed, we should use closed date, but for now live duration
        const diff = end - start;
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        return `${days}d ${hours}h`;
    };

    const handleAddNote = (e: React.FormEvent) => {
        e.preventDefault();
        if (!noteText.trim()) return;

        const newNote: InternalNote = {
            id: Math.random().toString(36).substring(7),
            text: noteText,
            author: currentUser.fullName,
            role: currentUser.role,
            timestamp: new Date().toISOString(),
            isSystemLog: false
        };

        const updatedNotes = [...(report.internalNotes || []), newNote];
        onUpdate({ ...report, internalNotes: updatedNotes });
        setNoteText('');
    };

    const handleStatusChange = (newStatus: ReportData['reportStatus']) => {
        const log: InternalNote = {
            id: Math.random().toString(36).substring(7),
            text: `Status changed from ${report.reportStatus} to ${newStatus}`,
            author: currentUser.fullName,
            role: currentUser.role,
            timestamp: new Date().toISOString(),
            isSystemLog: true
        };
        onUpdate({ ...report, reportStatus: newStatus, internalNotes: [...(report.internalNotes || []), log] });
    };

    const handleRequestReview = (role: UserRole) => {
        const log: InternalNote = {
            id: Math.random().toString(36).substring(7),
            text: `Requested review from: ${role}`,
            author: currentUser.fullName,
            role: currentUser.role,
            timestamp: new Date().toISOString(),
            isSystemLog: true
        };
        onUpdate({ ...report, reviewRequested: role, internalNotes: [...(report.internalNotes || []), log] });
    };

    const getStatusColor = (s: string) => {
        switch(s) {
            case 'Pending': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case 'Under Review': return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'Verified': return 'bg-green-100 text-green-800 border-green-200';
            case 'False Alarm': return 'bg-gray-100 text-gray-800 border-gray-200';
            case 'Closed': return 'bg-purple-100 text-purple-800 border-purple-200';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    return (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex justify-center items-center p-4">
            <div className="bg-white dark:bg-gray-900 w-full max-w-7xl h-[90vh] rounded-xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 dark:border-gray-700">
                
                {/* HEADER */}
                <div className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        <div className="bg-white dark:bg-gray-700 px-3 py-1 rounded border border-gray-300 dark:border-gray-600 font-mono font-bold text-lg text-gray-700 dark:text-gray-200">
                            {report.caseId}
                        </div>
                        <div className={`px-3 py-1 rounded-full text-xs font-bold border uppercase ${getStatusColor(report.reportStatus)}`}>
                            {report.reportStatus}
                        </div>
                        {report.priority === 'HIGH' && (
                            <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-800 border border-orange-200 text-xs font-bold animate-pulse">
                                HIGH PRIORITY
                            </span>
                        )}
                        <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 border-l pl-4 border-gray-300 dark:border-gray-600">
                            <span>⏱️ Duration: {calculateDuration()}</span>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                        <button onClick={() => generatePdfReport(report)} className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-600 text-sm text-gray-700 dark:text-gray-200">
                            <span>📥</span> Export Ticket PDF
                        </button>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-2">
                            ✕
                        </button>
                    </div>
                </div>

                {/* MAIN LAYOUT */}
                <div className="flex-1 flex overflow-hidden">
                    
                    {/* LEFT SIDEBAR (Actions & Context) */}
                    <div className="w-64 bg-gray-50 dark:bg-gray-800/50 border-r border-gray-200 dark:border-gray-700 p-4 flex flex-col gap-6 overflow-y-auto">
                        
                        {/* Workflow Actions */}
                        <div className="space-y-3">
                            <h3 className="text-xs font-bold uppercase text-gray-500 dark:text-gray-400 tracking-wider">Workflow</h3>
                            
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Change Status</label>
                                <select 
                                    value={report.reportStatus} 
                                    onChange={(e) => handleStatusChange(e.target.value as any)}
                                    className="w-full text-sm border-gray-300 rounded bg-white dark:bg-gray-700 dark:text-white dark:border-gray-600 p-2"
                                >
                                    <option>Pending</option>
                                    <option>Under Review</option>
                                    <option>Verified</option>
                                    <option>False Alarm</option>
                                    <option>Closed</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Request Review From</label>
                                <select 
                                    value={report.reviewRequested || ''}
                                    onChange={(e) => handleRequestReview(e.target.value as UserRole)}
                                    className="w-full text-sm border-gray-300 rounded bg-white dark:bg-gray-700 dark:text-white dark:border-gray-600 p-2"
                                >
                                    <option value="">-- None --</option>
                                    <option value="Forensic">Forensics Team</option>
                                    <option value="Police">Local Police</option>
                                    <option value="Admin">Administrator</option>
                                </select>
                            </div>
                        </div>

                        {/* Reporter Info */}
                        <div className="space-y-2">
                            <h3 className="text-xs font-bold uppercase text-gray-500 dark:text-gray-400 tracking-wider">Reporter Metadata</h3>
                            <div className="p-2 bg-white dark:bg-gray-700 rounded border border-gray-200 dark:border-gray-600 text-xs break-all">
                                <p className="font-bold">IP Address:</p>
                                <p className="font-mono text-gray-600 dark:text-gray-300 mb-2">{report.reporter.ipAddress}</p>
                                
                                <p className="font-bold">Tier:</p>
                                <p className="font-mono text-gray-600 dark:text-gray-300 mb-2">{report.reporter.tier}</p>
                                
                                <p className="font-bold">Device Hash:</p>
                                <p className="font-mono text-gray-400 text-[10px]">{report.reporter.deviceFingerprint}</p>
                            </div>
                        </div>

                         {/* Risk Factors */}
                         {report.riskFactors.length > 0 && (
                             <div className="space-y-2">
                                 <h3 className="text-xs font-bold uppercase text-orange-500 tracking-wider">Risk Factors</h3>
                                 <div className="flex flex-wrap gap-2">
                                     {report.riskFactors.map(r => (
                                         <span key={r} className="px-2 py-1 bg-orange-50 text-orange-700 border border-orange-100 rounded text-[10px] font-bold">{r}</span>
                                     ))}
                                 </div>
                             </div>
                         )}
                    </div>

                    {/* CENTER CONTENT (Tabs) */}
                    <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-gray-900 overflow-hidden">
                        <div className="flex border-b border-gray-200 dark:border-gray-700">
                            <button 
                                onClick={() => setActiveTab('details')} 
                                className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'details' ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                            >
                                Case Details
                            </button>
                            <button 
                                onClick={() => setActiveTab('evidence')} 
                                className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'evidence' ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                            >
                                Evidence & Media
                            </button>
                            <button 
                                onClick={() => setActiveTab('metadata')} 
                                className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'metadata' ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                            >
                                Tech Metadata (Admin)
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            {activeTab === 'details' && (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                    <div className="space-y-4">
                                        <h3 className="text-lg font-bold text-gray-900 dark:text-white border-b pb-2">Suspect Profile</h3>
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                            <div><span className="text-gray-500 block">Name</span> {report.suspect.name || 'Unknown'}</div>
                                            <div><span className="text-gray-500 block">Gender/Age</span> {report.suspect.gender}, {report.suspect.age}</div>
                                            <div><span className="text-gray-500 block">Height/Build</span> {report.suspect.height}, {report.suspect.build}</div>
                                            <div><span className="text-gray-500 block">Hair/Skin</span> {report.suspect.hair}, {report.suspect.skinColor}</div>
                                            <div className="col-span-2"><span className="text-gray-500 block">Clothing</span> {report.suspect.clothingTop} (Top), {report.suspect.clothingPants} (Bottom)</div>
                                            <div className="col-span-2"><span className="text-gray-500 block">Distinguishing Features</span> {report.suspect.tattoos}, {report.suspect.facialDetails}</div>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <h3 className="text-lg font-bold text-gray-900 dark:text-white border-b pb-2">Incident & Location</h3>
                                        <div className="space-y-3 text-sm">
                                            <div><span className="text-gray-500 block">Address</span> {report.location.manualAddress}, {report.location.city} ({report.location.pincode})</div>
                                            <div><span className="text-gray-500 block">Date/Time</span> {report.incident.date} at {report.incident.time}</div>
                                            <div><span className="text-gray-500 block">Narrative</span> <div className="p-2 bg-gray-50 dark:bg-gray-800 rounded mt-1">{report.incident.fullDescription}</div></div>
                                            <div><span className="text-gray-500 block">Environment</span> {report.incident.environmentalConditions}</div>
                                        </div>
                                    </div>
                                    
                                    <div className="space-y-4 lg:col-span-2">
                                        <h3 className="text-lg font-bold text-gray-900 dark:text-white border-b pb-2">Vehicle & Behavior</h3>
                                        <div className="grid grid-cols-3 gap-4 text-sm">
                                             <div><span className="text-gray-500 block">Vehicle</span> {report.suspect.vehicleType}</div>
                                             <div><span className="text-gray-500 block">Plate</span> {report.suspect.vehiclePlate}</div>
                                             <div><span className="text-gray-500 block">Direction</span> {report.suspect.vehicleDirection}</div>
                                             <div className="col-span-3"><span className="text-gray-500 block">Behaviors</span> {report.suspect.behaviors.join(', ')}</div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'evidence' && (
                                <div className="space-y-6">
                                    <h3 className="text-lg font-bold">Photographic Evidence</h3>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                        {report.location.landmarkPhoto && (
                                            <div>
                                                <img src={report.location.landmarkPhoto.dataUrl} className="w-full h-48 object-cover rounded shadow border border-gray-200" />
                                                <p className="text-xs text-center mt-1 text-gray-500">Location Context</p>
                                            </div>
                                        )}
                                        {report.evidencePhotos.map((p, i) => (
                                            <div key={i}>
                                                <img src={p.dataUrl} className="w-full h-48 object-cover rounded shadow border border-gray-200" />
                                                <p className="text-xs text-center mt-1 text-gray-500">Suspect/Item {i+1}</p>
                                            </div>
                                        ))}
                                    </div>

                                    <h3 className="text-lg font-bold pt-4 border-t">Audio Evidence</h3>
                                    <div className="space-y-2">
                                        {report.incident.environmentalAudio && (
                                            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded border flex items-center gap-3">
                                                <span>🔊</span>
                                                <div className="flex-1">
                                                    <p className="text-xs font-bold uppercase">Environment Noise</p>
                                                    <audio controls src={report.incident.environmentalAudio.dataUrl} className="h-6 w-full mt-1" />
                                                </div>
                                            </div>
                                        )}
                                        {report.incident.audioEvidence && (
                                            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded border flex items-center gap-3">
                                                <span>🎙️</span>
                                                <div className="flex-1">
                                                    <p className="text-xs font-bold uppercase">Verbal Statement</p>
                                                    <audio controls src={report.incident.audioEvidence.dataUrl} className="h-6 w-full mt-1" />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {activeTab === 'metadata' && (
                                <div className="space-y-6 font-mono text-xs">
                                    <div className="bg-gray-900 text-green-400 p-4 rounded-lg overflow-x-auto">
                                        <h4 className="text-white font-bold border-b border-gray-700 pb-2 mb-2">BROWSER FINGERPRINT & METADATA</h4>
                                        <pre>{JSON.stringify(report.reporter.browserMetadata, null, 2)}</pre>
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded border">
                                            <h4 className="font-bold mb-2 border-b pb-1">Chain of Custody</h4>
                                            <p>Report Hash: <span className="break-all text-gray-500">{report.reportHash}</span></p>
                                            <p className="mt-2">Digital Signature: <span className="break-all text-blue-600">{report.digitalSignature}</span></p>
                                            <p className="mt-2">Timestamp: {report.submissionTimestamp}</p>
                                        </div>
                                        <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded border">
                                            <h4 className="font-bold mb-2 border-b pb-1">Consent Headers</h4>
                                            <p>Version: {report.consent?.version}</p>
                                            <p>Accepted: {report.consent?.timestamp}</p>
                                            <ul className="list-disc list-inside mt-2 text-gray-600 dark:text-gray-400">
                                                {Object.entries(report.consent?.purposes || {}).map(([k,v]) => (
                                                    <li key={k}>{k}: {v ? 'GRANTED' : 'DENIED'}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* RIGHT SIDEBAR (Activity Stream) */}
                    <div className="w-80 bg-gray-50 dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 flex flex-col">
                        <div className="p-3 border-b border-gray-200 dark:border-gray-700 font-bold text-sm text-gray-700 dark:text-gray-200">
                            Activity Stream & Notes
                        </div>
                        
                        <div className="flex-1 overflow-y-auto p-3 space-y-4">
                            {/* Start of timeline */}
                            <div className="relative pl-4 border-l-2 border-gray-200 dark:border-gray-700">
                                <div className="mb-4">
                                    <div className="absolute -left-[5px] mt-1.5 w-2 h-2 rounded-full bg-gray-400"></div>
                                    <p className="text-xs text-gray-500">{new Date(report.submissionTimestamp).toLocaleString()}</p>
                                    <p className="text-sm font-medium text-gray-900 dark:text-white">Report Submitted</p>
                                </div>
                                
                                {report.internalNotes?.map((note, idx) => (
                                    <div key={idx} className="mb-4">
                                        <div className={`absolute -left-[5px] mt-1.5 w-2 h-2 rounded-full ${note.isSystemLog ? 'bg-blue-400' : 'bg-green-500'}`}></div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">{note.author} <span className="font-normal text-gray-500">({note.role})</span></span>
                                            <span className="text-[10px] text-gray-400">{new Date(note.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                                        </div>
                                        <div className={`mt-1 text-sm p-2 rounded ${note.isSystemLog ? 'bg-blue-50 text-blue-800 italic' : 'bg-white dark:bg-gray-700 border dark:border-gray-600 shadow-sm'}`}>
                                            {note.text}
                                        </div>
                                    </div>
                                ))}
                                <div ref={bottomRef} />
                            </div>
                        </div>

                        <div className="p-3 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
                            <form onSubmit={handleAddNote}>
                                <textarea 
                                    value={noteText}
                                    onChange={e => setNoteText(e.target.value)}
                                    placeholder="Add an internal note..."
                                    className="w-full text-sm border-gray-300 rounded-md focus:ring-brand-500 focus:border-brand-500 bg-gray-50 dark:bg-gray-700 dark:text-white p-2 resize-none"
                                    rows={3}
                                />
                                <button 
                                    type="submit"
                                    disabled={!noteText.trim()}
                                    className="mt-2 w-full py-2 bg-brand-600 text-white text-xs font-bold rounded hover:bg-brand-700 disabled:opacity-50"
                                >
                                    Post Note
                                </button>
                            </form>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default ReportTicketModal;
