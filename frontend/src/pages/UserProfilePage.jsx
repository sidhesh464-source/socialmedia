import React, { useState } from 'react';
import { User, Save, CheckCircle2 } from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function UserProfilePage() {
  const { profile, updateUserProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [organization, setOrganization] = useState(profile?.organization || '');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await updateUserProfile({ displayName: displayName.trim(), organization: organization.trim() });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="User Profile" subtitle="Manage your analyst identity and organization details">
      <div className="max-w-xl glass-card p-6">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-sky-500/20">
          <div className="w-12 h-12 rounded-full bg-electric-500/20 border border-electric-400/40 flex items-center justify-center text-cyancloud-400">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-bold text-white">{profile?.displayName || 'User'}</h2>
            <p className="text-xs text-slate-400">{profile?.email}</p>
          </div>
          <span className="ml-auto px-3 py-1 rounded-full text-xs font-mono uppercase bg-electric-500/20 text-electric-300">
            {profile?.role || 'analyst'}
          </span>
        </div>

        {saved && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Profile updated successfully.
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Organization / Lab</label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">User ID (UID)</label>
            <input type="text" value={profile?.uid || ''} disabled className="input-field opacity-60 font-mono" />
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>
      </div>
    </Layout>
  );
}
