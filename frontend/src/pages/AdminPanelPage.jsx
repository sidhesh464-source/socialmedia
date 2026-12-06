import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, Database, Activity, RefreshCw } from 'lucide-react';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function AdminPanelPage() {
  const { getAuthHeaders } = useAuth();
  const [users, setUsers] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [logs, setLogs] = useState({ activityLogs: [], storageLogs: [] });
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdminData = async () => {
    setLoading(true);
    setError('');
    try {
      const [uRes, dRes, lRes, aRes] = await Promise.all([
        apiRequest('/admin/users', { getAuthHeaders }),
        apiRequest('/datasets', { getAuthHeaders }),
        apiRequest('/admin/logs', { getAuthHeaders }),
        apiRequest('/analytics', { getAuthHeaders }),
      ]);
      setUsers(uRes.users || []);
      setDatasets(dRes.datasets || []);
      setLogs({
        activityLogs: lRes.activityLogs || [],
        storageLogs: lRes.storageLogs || [],
      });
      setAnalytics(aRes);
    } catch (err) {
      setError(err.message || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleRoleToggle = async (uid, currentRole) => {
    const nextRole = currentRole === 'admin' ? 'analyst' : 'admin';
    try {
      await apiRequest(`/admin/users/${uid}/role`, {
        method: 'PATCH',
        body: { role: nextRole },
        getAuthHeaders,
      });
      loadAdminData();
    } catch (err) {
      setError(err.message || 'Role update failed.');
    }
  };

  return (
    <Layout
      title="Admin Panel"
      subtitle="Server-verified administration for user roles, datasets, and system audit logs"
    >
      <div className="flex justify-end mb-4">
        <button onClick={loadAdminData} disabled={loading} className="btn-secondary">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && (
        <div className="mb-5 p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title="Registered Users" value={users.length} icon={Users} accent="text-amber-400" />
        <StatCard title="Total Datasets" value={datasets.length} icon={Database} accent="text-cyancloud-400" />
        <StatCard
          title="Total Social Posts"
          value={analytics?.totals?.totalPosts || 0}
          icon={Activity}
          accent="text-emerald-400"
        />
      </div>

      {/* User Management */}
      <div className="glass-card p-5 mb-6">
        <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-400" />
          User & Role Management
        </h3>
        {users.length === 0 ? (
          <p className="text-xs text-slate-400">
            No user documents synced to backend store yet (users appear once registered in Firebase Firestore).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-950/80 text-slate-400 font-mono">
                <tr>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-500/15">
                {users.map((u) => (
                  <tr key={u.uid || u.id}>
                    <td className="px-3 py-2.5 text-white font-medium">{u.displayName}</td>
                    <td className="px-3 py-2.5 text-slate-300">{u.email}</td>
                    <td className="px-3 py-2.5 font-mono uppercase text-cyancloud-400">{u.role}</td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        onClick={() => handleRoleToggle(u.uid || u.id, u.role)}
                        className="px-2.5 py-1 rounded bg-navy-800 hover:bg-navy-700 border border-sky-500/30 text-sky-200"
                      >
                        Switch to {u.role === 'admin' ? 'Analyst' : 'Admin'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Application Activity Logs */}
      <div className="glass-card p-5">
        <h3 className="text-sm font-bold text-white mb-3">Application & Processing Audit Logs</h3>
        <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
          {logs.activityLogs.map((l) => (
            <div
              key={l.id}
              className="p-3 rounded-lg bg-navy-950/70 border border-sky-500/15 flex items-center justify-between gap-3"
            >
              <div>
                <span className="font-mono text-cyancloud-400 mr-2">{l.action}</span>
                <span className="text-slate-300">{l.details}</span>
              </div>
              <span className="text-[10px] text-slate-500 shrink-0">
                {new Date(l.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
          {logs.activityLogs.length === 0 && (
            <p className="text-slate-400">No application logs recorded yet.</p>
          )}
        </div>
      </div>
    </Layout>
  );
}
