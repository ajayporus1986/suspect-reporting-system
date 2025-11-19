
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ReportData, SystemUser } from '../types';
import { generatePdfReport } from '../utils/pdfGenerator';
import { exportReportsToCsv } from '../utils/exportUtils';
import { useLanguage } from '../contexts/LanguageContext';
import { calculateKPIs } from '../services/analyticsService';
import { HIGH_RISK_ZONES } from '../constants';
import SystemDiagnostics from './SystemDiagnostics';
import UserManagement from './admin/UserManagement';
import ReportingRecipients from './admin/ReportingRecipients';
import Integrations from './admin/Integrations';
import ReportTicketModal from './ReportTicketModal';
import { logAuditEvent } from '../services/logger';

interface DashboardProps {
    reports: ReportData[];
    currentUser: SystemUser;
    onMarkAsFalse: (report: ReportData) => void; 
    onUpdateReport?: (report: ReportData) => void;
    onUserUpdate: (user: SystemUser) => void;
}

// --- MAP COMPONENT FOR DASHBOARD ---
const OverviewMap: React.FC<{ reports: ReportData[], onSelectReport: (r: ReportData) => void }> = ({ reports, onSelectReport }) => {
    const mapRef = useRef<HTMLDivElement>(null);
    const mapInstance = useRef<any>(null);
    const markersRef = useRef<any[]>([]);

    useEffect(() => {
        // @ts-ignore
        const L = window.L;
        if (!L || !mapRef.current) return;

        if (!mapInstance.current) {
            const map = L.map(mapRef.current).setView([22.5937, 78.9629], 4); // Center of India
            mapInstance.current = map;

            // Dark themed map for "Intelligence" feel
            L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
                subdomains: 'abcd',
                maxZoom: 19
            }).addTo(map);

            // 1. Plot High Risk Zones (Orange Circles instead of Red)
            HIGH_RISK_ZONES.forEach((zone: any) => {
                L.circle([zone.lat, zone.lng], {
                    color: 'orange',
                    fillColor: '#f90',
                    fillOpacity: 0.2,
                    radius: zone.radius
                }).addTo(map).bindPopup(`<strong>${zone.type === 'BORDER' ? '⚠️ BORDER ZONE' : '🏙️ MAJOR METRO'}</strong><br/>${zone.name}`);
            });
        }

        // Clear existing markers to prevent duplicates on re-render
        markersRef.current.forEach(m => mapInstance.current.removeLayer(m));
        markersRef.current = [];

        // 2. Plot Reports
        reports.forEach(report => {
            if (report.location.autoGps) {
                const isCritical = report.priority === 'HIGH';
                const color = isCritical ? 'orange' : 'blue';
                
                // Create custom marker icon
                const markerHtml = `
                    <div style="background-color: ${color}; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 4px rgba(0,0,0,0.5);"></div>
                `;
                
                const icon = L.divIcon({
                    className: 'custom-div-icon',
                    html: markerHtml,
                    iconSize: [12, 12],
                    iconAnchor: [6, 6]
                });

                const marker = L.marker([report.location.autoGps.latitude, report.location.autoGps.longitude], { icon }).addTo(mapInstance.current);
                markersRef.current.push(marker);
                
                marker.bindPopup(`
                    <div class="p-1">
                        <div class="font-bold text-sm mb-1">${report.caseId}</div>
                        <div class="text-xs mb-1">${report.reportType}</div>
                        <div class="text-xs font-semibold ${isCritical ? 'text-orange-600' : 'text-blue-600'}">${report.priority} PRIORITY</div>
                        <button id="btn-${report.caseId}" class="mt-2 text-xs bg-blue-600 text-white px-2 py-1 rounded">View Details</button>
                    </div>
                `);

                marker.on('popupopen', () => {
                    setTimeout(() => {
                        const btn = document.getElementById(`btn-${report.caseId}`);
                        if (btn) btn.onclick = () => onSelectReport(report);
                    }, 0);
                });
            }
        });
    }, [reports, onSelectReport]);

    return <div ref={mapRef} className="h-96 w-full rounded-lg shadow-inner border border-gray-300 dark:border-gray-600 z-0" />;
};

const Dashboard: React.FC<DashboardProps> = ({ reports, currentUser, onMarkAsFalse, onUpdateReport, onUserUpdate }) => {
    const { t } = useLanguage();
    const [activeTab, setActiveTab] = useState('overview');
    const [selectedTicket, setSelectedTicket] = useState<ReportData | null>(null);
    
    // Calculate Analytics (Rule-Based V2)
    const kpis = useMemo(() => calculateKPIs(reports, null, null, 'All'), [reports]);

    // Map new KPI structure to Overview Cards
    const statsCards = [
        { label: t('totalReports'), value: kpis.overview.total, color: 'bg-blue-500' },
        { label: t('criticalAlerts'), value: kpis.overview.critical, color: 'bg-orange-500' },
        { label: t('pendingReview'), value: kpis.overview.pending, color: 'bg-yellow-500' },
        { label: t('verifiedCases'), value: kpis.overview.verified, color: 'bg-green-500' }
    ];

    const handleTicketUpdate = (updatedReport: ReportData) => {
        if (onUpdateReport) {
            onUpdateReport(updatedReport);
            // Log audit action if status changed
            if (selectedTicket && selectedTicket.reportStatus !== updatedReport.reportStatus) {
                logAuditEvent(updatedReport.caseId, 'status_updated', currentUser.username, { 
                    oldStatus: selectedTicket.reportStatus, 
                    newStatus: updatedReport.reportStatus 
                });
            } else {
                logAuditEvent(updatedReport.caseId, 'note_added', currentUser.username, {});
            }
            setSelectedTicket(updatedReport); // Keep modal data fresh
        }
    };

    return (
        <div className="space-y-6">
            {selectedTicket && (
                <ReportTicketModal 
                    report={selectedTicket} 
                    currentUser={currentUser}
                    onClose={() => setSelectedTicket(null)} 
                    onUpdate={handleTicketUpdate}
                />
            )}

            <div className="flex flex-col lg:flex-row justify-between items-center">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 lg:mb-0">{t('dashboardTitle')}</h1>
                <div className="flex flex-wrap justify-center gap-2">
                    <button onClick={() => setActiveTab('overview')} className={`px-4 py-2 rounded text-sm font-medium transition-colors ${activeTab === 'overview' ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>{t('overview')}</button>
                    <button onClick={() => setActiveTab('analytics')} className={`px-4 py-2 rounded text-sm font-medium transition-colors ${activeTab === 'analytics' ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>{t('analytics')}</button>
                    <button onClick={() => setActiveTab('map')} className={`px-4 py-2 rounded text-sm font-medium transition-colors ${activeTab === 'map' ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>{t('map')}</button>
                    <button onClick={() => setActiveTab('system')} className={`px-4 py-2 rounded text-sm font-medium transition-colors ${activeTab === 'system' ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>System Health</button>
                    {currentUser.role === 'Admin' && (
                        <>
                             <button onClick={() => setActiveTab('users')} className={`px-4 py-2 rounded text-sm font-medium transition-colors ${activeTab === 'users' ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>{t('userManagement')}</button>
                             <button onClick={() => setActiveTab('reporting')} className={`px-4 py-2 rounded text-sm font-medium transition-colors ${activeTab === 'reporting' ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Reporting</button>
                             <button onClick={() => setActiveTab('integration')} className={`px-4 py-2 rounded text-sm font-medium transition-colors ${activeTab === 'integration' ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Integration</button>
                        </>
                    )}
                </div>
            </div>

            {activeTab === 'overview' && (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {statsCards.map((stat, idx) => (
                            <div key={idx} className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow flex items-center justify-between border-l-4 border-transparent hover:border-brand-500 transition-all">
                                <div>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
                                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
                                </div>
                                <div className={`w-2 h-12 rounded ${stat.color}`}></div>
                            </div>
                        ))}
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                            <div>
                                <h3 className="text-lg font-medium text-gray-900 dark:text-white">Ticket Management</h3>
                                <p className="text-xs text-gray-500">Click a row to open the case workspace.</p>
                            </div>
                            <button onClick={() => exportReportsToCsv(reports)} className="text-sm text-brand-600 hover:underline font-medium flex items-center">
                                <span className="mr-1">⬇</span> {t('exportCsv')}
                            </button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                <thead className="bg-gray-50 dark:bg-gray-700">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Case ID</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Priority</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Assigned/Review</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Location</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700 cursor-pointer">
                                    {reports.slice(0, 20).map((report) => (
                                        <tr 
                                            key={report.caseId} 
                                            className="hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"
                                            onClick={() => setSelectedTicket(report)}
                                        >
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-brand-600 font-mono">
                                                {report.caseId}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">{report.reportType}</td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                 {report.priority === 'HIGH' ? (
                                                    <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-orange-100 text-orange-800 animate-pulse">
                                                        HIGH
                                                    </span>
                                                 ) : (
                                                    <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                                                        LOW
                                                    </span>
                                                 )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                                    report.reportStatus === 'Verified' ? 'bg-green-100 text-green-800' : 
                                                    report.reportStatus === 'False Alarm' ? 'bg-gray-100 text-gray-800' : 
                                                    'bg-yellow-100 text-yellow-800'
                                                }`}>
                                                    {report.reportStatus}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {report.reviewRequested ? (
                                                    <span className="text-xs bg-purple-100 text-purple-800 px-2 py-0.5 rounded border border-purple-200">
                                                        Req: {report.reviewRequested}
                                                    </span>
                                                ) : <span className="text-xs text-gray-400">-</span>}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{report.location.city}, {report.location.state}</td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(report.submissionTimestamp).toLocaleDateString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {reports.length === 0 && <div className="p-4 text-center text-gray-500">No reports found</div>}
                        </div>
                    </div>
                </>
            )}

            {activeTab === 'analytics' && (
                <div className="space-y-8">
                    {/* DASHBOARD A: THREAT INTELLIGENCE */}
                    <div>
                        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 border-l-4 border-orange-500 pl-3">
                            A. Intelligence Summary
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                            <div className="bg-white dark:bg-gray-800 p-5 rounded shadow border-t-4 border-orange-600">
                                <div className="text-3xl font-black text-orange-600">{kpis.threat.criticalLast24h}</div>
                                <div className="text-xs font-bold text-gray-500 uppercase mt-1">High Priority (24h)</div>
                            </div>
                            <div className="bg-white dark:bg-gray-800 p-5 rounded shadow border-t-4 border-orange-400">
                                <div className="text-3xl font-black text-orange-500">{kpis.threat.borderZoneStats.total}</div>
                                <div className="text-xs font-bold text-gray-500 uppercase mt-1">High Risk Zone Activity</div>
                            </div>
                            <div className="bg-white dark:bg-gray-800 p-5 rounded shadow border-t-4 border-yellow-500">
                                <div className="text-3xl font-black text-yellow-600">{kpis.threat.repeatDevices}</div>
                                <div className="text-xs font-bold text-gray-500 uppercase mt-1">Repeat Device Patterns</div>
                            </div>
                            <div className="bg-white dark:bg-gray-800 p-5 rounded shadow border-t-4 border-blue-500">
                                <div className="text-3xl font-black text-blue-600">{kpis.threat.hotspotSpikes.length}</div>
                                <div className="text-xs font-bold text-gray-500 uppercase mt-1">Hotspot Spikes Detected</div>
                            </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-white dark:bg-gray-800 p-4 rounded shadow">
                                <h4 className="font-bold text-gray-700 dark:text-gray-300 mb-3 text-sm uppercase">Keyword Vectors (24h)</h4>
                                <div className="space-y-3">
                                    {Object.entries(kpis.threat.criticalByKeyword).map(([key, val]) => (
                                        <div key={key}>
                                            <div className="flex justify-between text-xs mb-1">
                                                <span>{key}</span>
                                                <span className="font-bold">{val}</span>
                                            </div>
                                            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                                                <div className="bg-orange-500 h-2 rounded-full" style={{ width: `${Math.min((val/10)*100, 100)}%` }}></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="bg-white dark:bg-gray-800 p-4 rounded shadow">
                                <h4 className="font-bold text-gray-700 dark:text-gray-300 mb-3 text-sm uppercase">Hotspot Spikes</h4>
                                {kpis.threat.hotspotSpikes.length > 0 ? (
                                    <ul className="space-y-2 text-sm">
                                        {kpis.threat.hotspotSpikes.map((spike, i) => (
                                            <li key={i} className="flex justify-between border-b border-gray-100 dark:border-gray-700 pb-1">
                                                <span className="font-mono font-bold">{spike.pincode}</span>
                                                <span className="text-orange-600 font-bold">{spike.count24h} <span className="text-gray-400 font-normal text-xs">(Avg: {spike.avg7d})</span></span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <div className="text-sm text-gray-500 text-center py-4">No anomalies detected in last 24h.</div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* DASHBOARD B: OPERATIONS */}
                    <div>
                         <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 border-l-4 border-blue-500 pl-3">
                            B. Operations & Investigation
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                             {/* Funnel Flow Visualization */}
                             <div className="bg-white dark:bg-gray-800 p-4 rounded shadow text-center">
                                 <div className="text-2xl font-bold text-gray-800 dark:text-white">{kpis.operations.lifecycle.submissionToView}m</div>
                                 <div className="text-xs text-gray-500">Avg. Time to View</div>
                             </div>
                             <div className="bg-white dark:bg-gray-800 p-4 rounded shadow text-center">
                                 <div className="text-2xl font-bold text-gray-800 dark:text-white">{kpis.operations.lifecycle.viewToAction}m</div>
                                 <div className="text-xs text-gray-500">Avg. View to Action</div>
                             </div>
                             <div className="bg-white dark:bg-gray-800 p-4 rounded shadow text-center">
                                 <div className="text-2xl font-bold text-gray-800 dark:text-white">{kpis.operations.lifecycle.actionToClose}m</div>
                                 <div className="text-xs text-gray-500">Avg. Action to Close</div>
                             </div>
                        </div>

                        {kpis.operations.slaBreaches > 0 && (
                            <div className="bg-orange-50 border border-orange-200 p-4 rounded mb-4 flex items-center text-orange-800">
                                <span className="text-2xl mr-3">⚠️</span>
                                <div>
                                    <div className="font-bold">SLA BREACH ALERT</div>
                                    <div className="text-sm">{kpis.operations.slaBreaches} Priority Reports not viewed within 60 minutes.</div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* DASHBOARD C: ABUSE & SPAM */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 border-l-4 border-purple-500 pl-3">
                                C. Abuse & Spam Detection
                            </h3>
                            <div className="bg-white dark:bg-gray-800 p-4 rounded shadow">
                                <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                                    <li className="py-3 flex justify-between">
                                        <span className="text-sm text-gray-600 dark:text-gray-300">Suspicious Devices (>5 Reports)</span>
                                        <span className="font-bold text-purple-600">{kpis.abuse.suspiciousDevices}</span>
                                    </li>
                                    <li className="py-3 flex justify-between">
                                        <span className="text-sm text-gray-600 dark:text-gray-300">OTP Failure Rate</span>
                                        <span className={`font-bold ${parseFloat(String(kpis.abuse.otpFailureRate)) > 20 ? 'text-orange-600' : 'text-green-600'}`}>{kpis.abuse.otpFailureRate}%</span>
                                    </li>
                                    <li className="py-3 flex justify-between">
                                        <span className="text-sm text-gray-600 dark:text-gray-300">Low-Quality Anonymous Reports</span>
                                        <span className="font-bold text-orange-600">{kpis.abuse.anonymousAbuse}</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                        
                        {/* DASHBOARD D: DATA QUALITY */}
                        <div>
                             <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 border-l-4 border-green-500 pl-3">
                                D. Evidence & Quality
                            </h3>
                            <div className="bg-white dark:bg-gray-800 p-4 rounded shadow space-y-4">
                                <div>
                                    <div className="flex justify-between text-xs mb-1">
                                        <span>Location Photo Attached</span>
                                        <span className="font-bold">{kpis.quality.completeness.locPhoto.toFixed(1)}%</span>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                                        <div className="bg-green-500 h-1.5 rounded-full" style={{width: `${kpis.quality.completeness.locPhoto}%`}}></div>
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between text-xs mb-1">
                                        <span>Suspect Photos Attached</span>
                                        <span className="font-bold">{kpis.quality.completeness.suspectPhoto.toFixed(1)}%</span>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                                        <div className="bg-green-500 h-1.5 rounded-full" style={{width: `${kpis.quality.completeness.suspectPhoto}%`}}></div>
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between text-xs mb-1">
                                        <span>Valid GPS Lock</span>
                                        <span className="font-bold">{kpis.quality.completeness.validGps.toFixed(1)}%</span>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                                        <div className="bg-green-500 h-1.5 rounded-full" style={{width: `${kpis.quality.completeness.validGps}%`}}></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    {/* DASHBOARD E: SYSTEM */}
                     <div>
                        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 border-l-4 border-gray-500 pl-3">
                            E. System Health
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                             <div className="bg-white dark:bg-gray-800 p-3 rounded shadow text-center">
                                 <div className="text-xl font-bold">{kpis.system.pwaOffline}</div>
                                 <div className="text-[10px] uppercase text-gray-500">Offline Reports</div>
                             </div>
                             <div className="bg-white dark:bg-gray-800 p-3 rounded shadow text-center">
                                 <div className="text-xl font-bold text-green-600">{kpis.system.otpSuccessRate}%</div>
                                 <div className="text-[10px] uppercase text-gray-500">OTP Success</div>
                             </div>
                             <div className="bg-white dark:bg-gray-800 p-3 rounded shadow text-center">
                                 <div className="text-xl font-bold text-orange-600">{kpis.system.securityAlerts}</div>
                                 <div className="text-[10px] uppercase text-gray-500">Security Alerts</div>
                             </div>
                             <div className="bg-white dark:bg-gray-800 p-3 rounded shadow text-center">
                                 <div className="text-xl font-bold text-blue-600">100%</div>
                                 <div className="text-[10px] uppercase text-gray-500">Uptime</div>
                             </div>
                        </div>
                     </div>
                </div>
            )}

            {activeTab === 'map' && (
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-medium text-gray-900 dark:text-white">Geospatial Intelligence Map</h3>
                        <div className="text-sm text-gray-500">
                            <span className="inline-block w-3 h-3 rounded-full bg-orange-500 mr-1"></span> High Priority
                            <span className="inline-block w-3 h-3 rounded-full bg-blue-500 ml-4 mr-1"></span> Standard
                            <span className="inline-block w-3 h-3 rounded-full bg-orange-400 ml-4 mr-1"></span> High Risk Zone
                        </div>
                    </div>
                    <OverviewMap reports={reports} onSelectReport={(r) => { setSelectedTicket(r); }} />
                </div>
            )}

            {activeTab === 'system' && (
                <SystemDiagnostics />
            )}

            {activeTab === 'users' && currentUser.role === 'Admin' && (
                <UserManagement />
            )}

            {activeTab === 'reporting' && currentUser.role === 'Admin' && (
                <ReportingRecipients reports={reports} />
            )}
            
            {activeTab === 'integration' && currentUser.role === 'Admin' && (
                <Integrations />
            )}
        </div>
    );
};

export default Dashboard;
