
import React, { useState, useEffect } from 'react';
import { ReportingRecipient, ReportDeliveryLog, ReportFrequency, ReportData } from '../../types';
import { reportingService } from '../../services/reportingService';
import { INDIAN_STATES } from '../../constants';
import { useLanguage } from '../../contexts/LanguageContext';

interface Props {
    reports: ReportData[]; // Passed for report simulation/aggregation context
}

const ReportingRecipients: React.FC<Props> = ({ reports }) => {
    const [recipients, setRecipients] = useState<ReportingRecipient[]>([]);
    const [logs, setLogs] = useState<ReportDeliveryLog[]>([]);
    const [view, setView] = useState<'list' | 'logs'>('list');
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const { t } = useLanguage();

    // Form State
    const [formData, setFormData] = useState({
        email: '',
        stateName: 'All',
        personOrDepartment: '',
        frequency: 'daily' as ReportFrequency,
        active: true
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = () => {
        setRecipients(reportingService.getAllRecipients());
        setLogs(reportingService.getLogs());
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (editingId) {
                reportingService.updateRecipient(editingId, formData);
            } else {
                reportingService.addRecipient(formData);
            }
            setShowModal(false);
            setEditingId(null);
            setFormData({ email: '', stateName: 'All', personOrDepartment: '', frequency: 'daily', active: true });
            loadData();
        } catch (err: any) {
            alert(err.message);
        }
    };

    const handleEdit = (r: ReportingRecipient) => {
        setFormData({
            email: r.email,
            stateName: r.stateName,
            personOrDepartment: r.personOrDepartment,
            frequency: r.frequency,
            active: r.active
        });
        setEditingId(r.id);
        setShowModal(true);
    };

    const handleDelete = (id: string) => {
        if (window.confirm("Delete this recipient?")) {
            reportingService.deleteRecipient(id);
            loadData();
        }
    };

    const handleTestRun = async (freq: ReportFrequency) => {
        if (window.confirm(`Manually trigger all ${freq} reports? This will simulate sending emails.`)) {
            await reportingService.runScheduledReport(freq, reports);
            loadData();
            alert("Reports generated. Check logs tab.");
        }
    };

    // Universal High-Contrast Input Style
    const inputClass = "w-full border border-gray-300 p-2 rounded bg-white text-gray-900 text-sm placeholder-gray-500";

    return (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Automated Reporting & Alerts</h2>
                <div className="space-x-2">
                    <button onClick={() => setView('list')} className={`px-3 py-1 rounded text-sm ${view === 'list' ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-700'}`}>Recipients</button>
                    <button onClick={() => setView('logs')} className={`px-3 py-1 rounded text-sm ${view === 'logs' ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-700'}`}>Delivery Logs</button>
                </div>
            </div>

            {view === 'list' && (
                <>
                    <div className="flex justify-between mb-4">
                        <div className="space-x-2">
                            <span className="text-xs font-bold text-gray-500 uppercase">Test Scheduler:</span>
                            <button onClick={() => handleTestRun('daily')} className="px-2 py-1 bg-blue-50 text-blue-600 text-xs rounded border border-blue-200 hover:bg-blue-100">Run Daily</button>
                            <button onClick={() => handleTestRun('weekly')} className="px-2 py-1 bg-blue-50 text-blue-600 text-xs rounded border border-blue-200 hover:bg-blue-100">Run Weekly</button>
                        </div>
                        <button onClick={() => { setEditingId(null); setFormData({ email: '', stateName: 'All', personOrDepartment: '', frequency: 'daily', active: true }); setShowModal(true); }} className="bg-green-600 text-white px-4 py-2 rounded text-sm hover:bg-green-700 shadow">
                            + Add Recipient
                        </button>
                    </div>

                    <div className="overflow-x-auto border rounded-lg">
                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                            <thead className="bg-gray-50 dark:bg-gray-700">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name/Dept</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">State Scope</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Frequency</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                                {recipients.map(r => (
                                    <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-4 py-3 font-medium">{r.personOrDepartment}</td>
                                        <td className="px-4 py-3 text-gray-500">{r.email}</td>
                                        <td className="px-4 py-3">
                                            <span className="bg-gray-100 px-2 py-1 rounded text-xs">{r.stateName}</span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${r.frequency === 'realtime' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                                                {r.frequency}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            {r.active ? <span className="text-green-600">Active</span> : <span className="text-red-400">Disabled</span>}
                                        </td>
                                        <td className="px-4 py-3 space-x-2">
                                            <button onClick={() => handleEdit(r)} className="text-blue-600 hover:underline">Edit</button>
                                            <button onClick={() => handleDelete(r.id)} className="text-red-600 hover:underline">Delete</button>
                                        </td>
                                    </tr>
                                ))}
                                {recipients.length === 0 && (
                                    <tr><td colSpan={6} className="p-4 text-center text-gray-500">No recipients configured. Add one to start automated reporting.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {view === 'logs' && (
                <div className="overflow-x-auto border rounded-lg max-h-[500px]">
                    <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                        <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Time</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Recipient</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Type</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Status</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Details</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {logs.map(l => (
                                <tr key={l.id}>
                                    <td className="px-4 py-2 whitespace-nowrap text-gray-500">{new Date(l.attemptedAt).toLocaleString()}</td>
                                    <td className="px-4 py-2">{l.recipientEmail}</td>
                                    <td className="px-4 py-2 uppercase text-xs">{l.frequency}</td>
                                    <td className="px-4 py-2">
                                        {l.status === 'sent' ? <span className="text-green-600">Sent</span> : <span className="text-red-600">Failed</span>}
                                    </td>
                                    <td className="px-4 py-2 text-gray-500 truncate max-w-xs">{l.details}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full p-6">
                        <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">{editingId ? 'Edit Recipient' : 'Add New Recipient'}</h3>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Person / Department Name</label>
                                <input required value={formData.personOrDepartment} onChange={e => setFormData({...formData, personOrDepartment: e.target.value})} className={inputClass} placeholder="e.g. Home Minister Office" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Email Address</label>
                                <input type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className={inputClass} placeholder="official@gov.in" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">State Scope</label>
                                    <select value={formData.stateName} onChange={e => setFormData({...formData, stateName: e.target.value})} className={inputClass}>
                                        <option value="All">All India</option>
                                        {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Frequency</label>
                                    <select value={formData.frequency} onChange={e => setFormData({...formData, frequency: e.target.value as ReportFrequency})} className={inputClass}>
                                        <option value="daily">Daily Digest</option>
                                        <option value="weekly">Weekly Digest</option>
                                        <option value="monthly">Monthly Digest</option>
                                        <option value="quarterly">Quarterly Digest</option>
                                        <option value="realtime">🚨 Real-time Alerts</option>
                                    </select>
                                </div>
                            </div>
                            <div className="flex items-center">
                                <input type="checkbox" checked={formData.active} onChange={e => setFormData({...formData, active: e.target.checked})} className="w-4 h-4 text-brand-600 rounded border-gray-300 focus:ring-brand-500" />
                                <label className="ml-2 text-sm text-gray-700 dark:text-gray-300">Active (Enabled)</label>
                            </div>
                            <div className="flex justify-end gap-2 mt-4 pt-4 border-t dark:border-gray-700">
                                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 text-sm">Cancel</button>
                                <button type="submit" className="px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700 text-sm">Save Recipient</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ReportingRecipients;
