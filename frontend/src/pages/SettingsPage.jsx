import React, { useEffect, useState } from 'react';
import { Settings, Server, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function SettingsPage() {
  const { isFirebaseConfigured } = useAuth();
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const checkHealth = async () => {
    setChecking(true);
    setError('');
    try {
      const res = await apiRequest('/health');
      setHealth(res);
    } catch (err) {
      setError(err.message || 'Backend API unreachable.');
      setHealth(null);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <Layout title="Settings" subtitle="Cluster simulation parameters and cloud backend connectivity">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Server className="w-5 h-5 text-cyancloud-400" />
              Backend & Cloud Status
            </h2>
            <button onClick={checkHealth} disabled={checking} className="btn-secondary py-1.5 px-3 text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} /> Test
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-lg bg-navy-950/70 border border-sky-500/20 flex items-center justify-between">
              <span className="text-slate-300">Frontend Firebase Web SDK</span>
              {isFirebaseConfigured ? (
                <span className="text-emerald-400 font-mono flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                </span>
              ) : (
                <span className="text-amber-300 font-mono flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Local Demo Mode
                </span>
              )}
            </div>

            <div className="p-3 rounded-lg bg-navy-950/70 border border-sky-500/20 flex items-center justify-between">
              <span className="text-slate-300">Node.js / Express REST API</span>
              {health ? (
                <span className="text-emerald-400 font-mono flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Online ({health.firebaseMode})
                </span>
              ) : (
                <span className="text-red-400 font-mono">{error || 'Offline'}</span>
              )}
            </div>
          </div>
        </div>

        <div className="glass-card p-6">
          <h2 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <Settings className="w-5 h-5 text-electric-300" />
            Hadoop Simulation Configuration
          </h2>
          <div className="space-y-2.5 text-xs text-slate-300">
            <div className="flex justify-between p-3 rounded-lg bg-navy-950/70 border border-sky-500/15">
              <span>HDFS Block Partition Size</span>
              <span className="font-mono text-cyancloud-400">25 records / block</span>
            </div>
            <div className="flex justify-between p-3 rounded-lg bg-navy-950/70 border border-sky-500/15">
              <span>HDFS Replication Factor</span>
              <span className="font-mono text-cyancloud-400">3x (datanode-01..04)</span>
            </div>
            <div className="flex justify-between p-3 rounded-lg bg-navy-950/70 border border-sky-500/15">
              <span>MapReduce Runtime</span>
              <span className="font-mono text-cyancloud-400">JavaScript (Node.js)</span>
            </div>
            <div className="flex justify-between p-3 rounded-lg bg-navy-950/70 border border-sky-500/15">
              <span>Classifier Method</span>
              <span className="font-mono text-cyancloud-400">Lexicon + Negation Heuristic</span>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
