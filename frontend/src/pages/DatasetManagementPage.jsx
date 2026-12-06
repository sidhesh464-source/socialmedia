import React, { useEffect, useState } from 'react';
import { Database, Eye, Cpu, RefreshCw, FileText, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function DatasetManagementPage() {
  const { getAuthHeaders } = useAuth();
  const navigate = useNavigate();

  const [datasets, setDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(false);

  const fetchDatasets = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/datasets', { getAuthHeaders });
      setDatasets(res.datasets || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, []);

  const handleViewDataset = async (ds) => {
    setSelectedDataset(ds);
    setLoadingPosts(true);
    try {
      const res = await apiRequest(`/datasets/${ds.id}`, { getAuthHeaders });
      setPosts(res.posts || []);
    } finally {
      setLoadingPosts(false);
    }
  };

  const handleDeleteDataset = async (ds) => {
    try {
      await apiRequest(`/datasets/${ds.id}`, {
        method: 'DELETE',
        getAuthHeaders,
      });
      if (selectedDataset?.id === ds.id) {
        setSelectedDataset(null);
        setPosts([]);
      }
      fetchDatasets();
    } catch (err) {
      alert(err.message || 'Failed to delete dataset.');
    }
  };

  return (
    <Layout
      title="Dataset Management"
      subtitle="Inspect collected datasets, duplicate removal stats, and individual social media records"
    >
      <div className="flex justify-between items-center mb-5">
        <p className="text-xs text-slate-400">
          {datasets.length} dataset{datasets.length === 1 ? '' : 's'} registered
        </p>
        <div className="flex items-center gap-2.5">
          {datasets.length > 0 && (
            <button
              onClick={async () => {
                await apiRequest('/datasets', { method: 'DELETE', getAuthHeaders });
                setSelectedDataset(null);
                setPosts([]);
                fetchDatasets();
              }}
              className="btn-secondary text-red-300 border-red-500/30 hover:bg-red-500/10"
            >
              <Trash2 className="w-4 h-4" /> Clear All Data
            </button>
          )}
          <button onClick={fetchDatasets} disabled={loading} className="btn-secondary">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {datasets.length === 0 && !loading ? (
        <div className="glass-card p-10 text-center">
          <Database className="w-10 h-10 text-cyancloud-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white mb-1">No Datasets Found</h3>
          <p className="text-xs text-slate-400">
            Collect posts or import a CSV/sample dataset to see them listed here.
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden mb-6">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-950/80 text-slate-400 uppercase font-mono">
                <tr>
                  <th className="px-4 py-3">Dataset Name</th>
                  <th className="px-4 py-3">File Name</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Records</th>
                  <th className="px-4 py-3">Duplicates Removed</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-500/15">
                {datasets.map((ds) => (
                  <tr key={ds.id} className="hover:bg-navy-800/40">
                    <td className="px-4 py-3 font-semibold text-white">{ds.name}</td>
                    <td className="px-4 py-3 font-mono text-slate-300">{ds.fileName}</td>
                    <td className="px-4 py-3 uppercase text-cyancloud-400">{ds.sourceType}</td>
                    <td className="px-4 py-3 font-mono text-white">{ds.recordCount}</td>
                    <td className="px-4 py-3 font-mono text-slate-400">{ds.duplicateCount || 0}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-medium">
                        {ds.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => handleViewDataset(ds)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-navy-800 hover:bg-navy-700 text-cyancloud-400 border border-sky-500/30"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                      <button
                        onClick={() => navigate(`/mapreduce?datasetId=${ds.id}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-electric-500/20 hover:bg-electric-500/30 text-electric-300 border border-electric-400/30"
                      >
                        <Cpu className="w-3.5 h-3.5" /> Process
                      </button>
                      <button
                        onClick={() => handleDeleteDataset(ds)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30"
                        title="Delete dataset"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedDataset && (
        <div className="glass-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-cyancloud-400" />
                Records in "{selectedDataset.name}"
              </h3>
              <p className="text-xs font-mono text-slate-400 mt-0.5">{selectedDataset.hdfsPath}</p>
            </div>
            <span className="text-xs text-slate-400">{posts.length} records</span>
          </div>

          {loadingPosts ? (
            <p className="text-xs text-slate-400">Loading dataset records...</p>
          ) : (
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-navy-950/80 text-slate-400 sticky top-0">
                  <tr>
                    <th className="px-3 py-2.5">Platform</th>
                    <th className="px-3 py-2.5">Username</th>
                    <th className="px-3 py-2.5">Cleaned Content</th>
                    <th className="px-3 py-2.5">Sentiment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-500/15">
                  {posts.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2.5 text-cyancloud-400 font-medium">{p.platform}</td>
                      <td className="px-3 py-2.5 text-slate-300">@{p.username}</td>
                      <td className="px-3 py-2.5 text-slate-200">{p.cleanedContent || p.content}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded font-medium ${
                            p.sentiment === 'Positive'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : p.sentiment === 'Negative'
                              ? 'bg-red-500/20 text-red-300'
                              : p.sentiment === 'Neutral'
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'bg-slate-600/30 text-slate-300'
                          }`}
                        >
                          {p.sentiment}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
