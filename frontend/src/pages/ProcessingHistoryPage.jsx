import React, { useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function ProcessingHistoryPage() {
  const { getAuthHeaders } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/results', { getAuthHeaders });
      setJobs(res.jobs || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  return (
    <Layout
      title="Processing History"
      subtitle="Audit trail of all executed MapReduce sentiment analysis jobs"
    >
      <div className="flex justify-between items-center mb-5">
        <span className="text-xs text-slate-400">{jobs.length} processing job(s)</span>
        <button onClick={loadJobs} disabled={loading} className="btn-secondary">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {jobs.length === 0 && !loading ? (
        <div className="glass-card p-10 text-center">
          <History className="w-10 h-10 text-cyancloud-400 mx-auto mb-3" />
          <p className="text-sm text-slate-400">No MapReduce jobs executed yet.</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-950/80 text-slate-400 uppercase font-mono">
                <tr>
                  <th className="px-4 py-3">Job ID</th>
                  <th className="px-4 py-3">Dataset</th>
                  <th className="px-4 py-3">Processed</th>
                  <th className="px-4 py-3">Pos / Neg / Neu</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Completed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-500/15">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-navy-800/40">
                    <td className="px-4 py-3 font-mono text-cyancloud-400">{job.id}</td>
                    <td className="px-4 py-3 font-semibold text-white">{job.datasetName}</td>
                    <td className="px-4 py-3 font-mono text-white">{job.processedRecords}</td>
                    <td className="px-4 py-3 font-mono">
                      <span className="text-emerald-300">{job.positiveCount}</span> /{' '}
                      <span className="text-red-300">{job.negativeCount}</span> /{' '}
                      <span className="text-sky-300">{job.neutralCount}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-300">{job.processingTimeMs} ms</td>
                    <td className="px-4 py-3 text-slate-400">
                      {new Date(job.completedAt || job.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Layout>
  );
}
