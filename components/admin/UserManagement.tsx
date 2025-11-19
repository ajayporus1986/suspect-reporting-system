
import React, { useState, useEffect } from 'react';
import { SystemUser, UserRole, Invite } from '../../types';
import { userService } from '../../services/userService';
import { INDIAN_STATES } from '../../constants';

const UserManagement: React.FC = () => {
    const [users, setUsers] = useState<SystemUser[]>([]);
    const [invites, setInvites] = useState<Invite[]>([]); // In a real app, you'd fetch these
    const [showInviteModal, setShowInviteModal] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [generatedLink, setGeneratedLink] = useState('');
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    // Form States
    const [formData, setFormData] = useState({
        id: '',
        username: '',
        password: '',
        fullName: '',
        email: '',
        phone: '',
        address: '',
        role: 'Analyst' as UserRole,
        stateAssigned: 'All'
    });

    const [inviteData, setInviteData] = useState({
        email: '',
        role: 'Analyst' as UserRole,
        stateAssigned: 'All'
    });

    // Universal High-Contrast Input Style
    // Forces White Background and Black Text regardless of theme
    const inputClass = "w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-brand-500 focus:border-brand-500 text-sm bg-white text-gray-900 placeholder-gray-500";

    useEffect(() => {
        loadUsers();
    }, []);

    const loadUsers = () => {
        setUsers(userService.getAllUsers());
    };

    const handleUnlock = (id: string) => {
        userService.unlockUser(id);
        setSuccessMsg("User unlocked successfully.");
        loadUsers();
        setTimeout(() => setSuccessMsg(''), 3000);
    };
    
    const handleToggleMfa = (user: SystemUser) => {
        const newState = !user.mfaEnabled;
        if(window.confirm(`Are you sure you want to ${newState ? 'ENABLE' : 'DISABLE'} MFA for ${user.username}?`)) {
            userService.toggleMfa(user.id, newState);
            loadUsers();
            setSuccessMsg(`MFA ${newState ? 'enabled' : 'disabled'} for ${user.username}`);
            setTimeout(() => setSuccessMsg(''), 3000);
        }
    };

    const handleDelete = (id: string, username: string) => {
        if (window.confirm(`Are you sure you want to delete user ${username}? This cannot be undone.`)) {
            userService.deleteUser(id);
            loadUsers();
        }
    };

    const handleInviteSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setGeneratedLink('');
        try {
            const token = userService.createInvite(inviteData.email, inviteData.role, inviteData.stateAssigned, 'Admin');
            const link = `${window.location.origin}?invite=${token}`;
            setGeneratedLink(link);
            setSuccessMsg("Invite generated! Share the link below.");
        } catch (e: any) {
            setError(e.message);
        }
    };

    const handleDirectCreateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        try {
            userService.directCreateUser({
                username: formData.username,
                passwordHash: formData.password,
                fullName: formData.fullName,
                email: formData.email,
                phone: formData.phone,
                address: formData.address,
                role: formData.role,
                stateAssigned: formData.stateAssigned
            }, 'Admin');
            setSuccessMsg(`User ${formData.username} created successfully.`);
            setShowCreateModal(false);
            loadUsers();
            resetForm();
            setTimeout(() => setSuccessMsg(''), 3000);
        } catch (e: any) {
            setError(e.message);
        }
    };

    const handleEditSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        try {
            userService.updateUser(formData.id, {
                fullName: formData.fullName,
                email: formData.email,
                phone: formData.phone,
                address: formData.address,
                role: formData.role,
                stateAssigned: formData.stateAssigned
            });
            setSuccessMsg(`User ${formData.username} updated successfully.`);
            setShowEditModal(false);
            loadUsers();
            resetForm();
            setTimeout(() => setSuccessMsg(''), 3000);
        } catch(e: any) {
            setError(e.message);
        }
    };

    const openEditModal = (user: SystemUser) => {
        setFormData({
            id: user.id,
            username: user.username,
            password: '', // Do not show password
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            address: user.address,
            role: user.role,
            stateAssigned: user.stateAssigned
        });
        setShowEditModal(true);
    };

    const resetForm = () => {
        setFormData({
            id: '', username: '', password: '', fullName: '', email: '', phone: '', address: '', role: 'Analyst', stateAssigned: 'All'
        });
        setError('');
    };

    return (
        <div className="space-y-6">
            {/* Header Actions */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white dark:bg-gray-800 p-4 rounded-lg shadow">
                <div>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">User Management</h2>
                    <p className="text-sm text-gray-500">Manage system access, roles, and security.</p>
                </div>
                <div className="flex gap-3">
                    <button 
                        onClick={() => setShowInviteModal(true)}
                        className="px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded hover:bg-brand-700 shadow"
                    >
                        📧 Invite User
                    </button>
                    <button 
                        onClick={() => { resetForm(); setShowCreateModal(true); }}
                        className="px-4 py-2 bg-gray-800 text-white text-sm font-medium rounded hover:bg-gray-900 shadow"
                    >
                        ➕ Direct Create
                    </button>
                </div>
            </div>

            {successMsg && <div className="p-4 bg-green-100 text-green-800 rounded border border-green-200">{successMsg}</div>}

            {/* Users Table */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                        <thead className="bg-gray-50 dark:bg-gray-700">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role / State</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Security</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {users.map(user => (
                                <tr key={user.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center">
                                            <div className="flex-shrink-0 h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center text-gray-600 font-bold">
                                                {user.username.charAt(0).toUpperCase()}
                                            </div>
                                            <div className="ml-4">
                                                <div className="text-sm font-medium text-gray-900 dark:text-white">{user.fullName}</div>
                                                <div className="text-sm text-gray-500">{user.email}</div>
                                                <div className="text-xs text-gray-400">@{user.username}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                                            {user.role}
                                        </span>
                                        <div className="text-xs text-gray-500 mt-1">{user.stateAssigned}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        {user.isLocked ? (
                                            <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">
                                                Locked
                                            </span>
                                        ) : (
                                            <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                                                Active
                                            </span>
                                        )}
                                        {user.mustChangePassword && <div className="text-xs text-orange-500 mt-1">Pass Reset Req.</div>}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        <div>MFA: {user.mfaEnabled ? '✅' : '❌'}</div>
                                        <div>Attempts: {user.failedLoginAttempts}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-3">
                                        <button onClick={() => openEditModal(user)} className="text-blue-600 hover:text-blue-900 font-bold">Edit</button>
                                        
                                        <button 
                                            onClick={() => handleToggleMfa(user)} 
                                            className={`font-bold text-xs border px-2 py-1 rounded ${user.mfaEnabled ? 'text-orange-600 border-orange-200 hover:bg-orange-50' : 'text-green-600 border-green-200 hover:bg-green-50'}`}
                                        >
                                            {user.mfaEnabled ? 'Disable MFA' : 'Enable MFA'}
                                        </button>

                                        {user.isLocked && (
                                            <button 
                                                onClick={() => handleUnlock(user.id)} 
                                                className="text-white bg-indigo-600 hover:bg-indigo-700 px-2 py-1 rounded text-xs"
                                            >
                                                Unlock
                                            </button>
                                        )}
                                        
                                        {user.username !== 'admin' && (
                                            <button onClick={() => handleDelete(user.id, user.username)} className="text-red-600 hover:text-red-900 font-bold">Delete</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Invite Modal */}
            {showInviteModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full p-6">
                        <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Send Invitation</h3>
                        <form onSubmit={handleInviteSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Email Address</label>
                                <input required type="email" value={inviteData.email} onChange={e => setInviteData({...inviteData, email: e.target.value})} className={inputClass} placeholder="user@gov.in" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Role</label>
                                    <select value={inviteData.role} onChange={e => setInviteData({...inviteData, role: e.target.value as UserRole})} className={inputClass}>
                                        <option value="Analyst">Analyst</option>
                                        <option value="Police">Police</option>
                                        <option value="Reviewer">Reviewer</option>
                                        <option value="Forensic">Forensic</option>
                                        <option value="NGO">NGO</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">State Scope</label>
                                    <select value={inviteData.stateAssigned} onChange={e => setInviteData({...inviteData, stateAssigned: e.target.value})} className={inputClass}>
                                        <option value="All">All India</option>
                                        {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>

                            {error && <p className="text-red-600 text-sm">{error}</p>}

                            {generatedLink ? (
                                <div className="p-3 bg-blue-50 border border-blue-100 rounded">
                                    <p className="text-xs text-blue-800 mb-1 font-bold">Invite Link Generated:</p>
                                    <input readOnly value={generatedLink} className="w-full text-xs p-1 bg-white border border-blue-200 text-gray-800" />
                                    <p className="text-xs text-blue-600 mt-1">Copy and send this to the user.</p>
                                </div>
                            ) : (
                                <button type="submit" className="w-full py-2 bg-brand-600 text-white rounded hover:bg-brand-700">Generate Link</button>
                            )}
                            
                            <button type="button" onClick={() => { setShowInviteModal(false); setGeneratedLink(''); setInviteData({email:'', role:'Analyst', stateAssigned:'All'}); }} className="w-full py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 mt-2">Close</button>
                        </form>
                    </div>
                </div>
            )}

            {/* Direct Create Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
                        <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Directly Create User</h3>
                        <form onSubmit={handleDirectCreateSubmit} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Username</label>
                                    <input required value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} className={inputClass} />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Initial Password</label>
                                    <input required type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className={inputClass} />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
                                <input required value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Email</label>
                                <input required type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Phone</label>
                                <input required value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className={inputClass} />
                            </div>
                             <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Address</label>
                                <input required value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} className={inputClass} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Role</label>
                                    <select value={formData.role} onChange={e => setFormData({...formData, role: e.target.value as UserRole})} className={inputClass}>
                                        <option value="Analyst">Analyst</option>
                                        <option value="Police">Police</option>
                                        <option value="Reviewer">Reviewer</option>
                                        <option value="Forensic">Forensic</option>
                                        <option value="NGO">NGO</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">State Scope</label>
                                    <select value={formData.stateAssigned} onChange={e => setFormData({...formData, stateAssigned: e.target.value})} className={inputClass}>
                                        <option value="All">All India</option>
                                        {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>

                            {error && <p className="text-red-600 text-sm">{error}</p>}
                            
                            <div className="flex gap-3 pt-4">
                                <button type="button" onClick={() => setShowCreateModal(false)} className="flex-1 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300">Cancel</button>
                                <button type="submit" className="flex-1 py-2 bg-brand-600 text-white rounded hover:bg-brand-700">Create User</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

             {/* Edit User Modal */}
            {showEditModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
                        <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Edit User: {formData.username}</h3>
                        <form onSubmit={handleEditSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
                                <input required value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Email</label>
                                <input required type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className={inputClass} />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Phone</label>
                                <input required value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className={inputClass} />
                            </div>
                             <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Address</label>
                                <input required value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} className={inputClass} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Role</label>
                                    <select value={formData.role} onChange={e => setFormData({...formData, role: e.target.value as UserRole})} className={inputClass}>
                                        <option value="Analyst">Analyst</option>
                                        <option value="Police">Police</option>
                                        <option value="Reviewer">Reviewer</option>
                                        <option value="Forensic">Forensic</option>
                                        <option value="NGO">NGO</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">State Scope</label>
                                    <select value={formData.stateAssigned} onChange={e => setFormData({...formData, stateAssigned: e.target.value})} className={inputClass}>
                                        <option value="All">All India</option>
                                        {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>

                            {error && <p className="text-red-600 text-sm">{error}</p>}
                            
                            <div className="flex gap-3 pt-4">
                                <button type="button" onClick={() => setShowEditModal(false)} className="flex-1 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300">Cancel</button>
                                <button type="submit" className="flex-1 py-2 bg-brand-600 text-white rounded hover:bg-brand-700">Update User</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserManagement;
