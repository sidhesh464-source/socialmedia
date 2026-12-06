import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children, requireAdmin = false }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-electric-500 border-t-cyancloud-400 rounded-full animate-spin" />
          <p className="text-sm text-sky-200">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && profile?.role !== 'admin') {
    return (
      <div className="p-8 max-w-xl mx-auto mt-16 glass-card text-center">
        <h2 className="text-xl font-bold text-red-400 mb-2">Access Restricted (Admin Only)</h2>
        <p className="text-slate-300 text-sm mb-4">
          Your current role is <span className="font-mono text-cyancloud-400">{profile?.role || 'analyst'}</span>.
          Administrator privileges are required to access the Admin Panel.
        </p>
      </div>
    );
  }

  return children;
}
