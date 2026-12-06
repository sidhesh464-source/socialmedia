import React, { useEffect, useState } from 'react';
import { HardDrive, Server, Layers, FileText, Info, RefreshCw } from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function HdfsStoragePage() {
  const { getAuthHeaders } = useAuth();
  const [datasets, setDatasets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDatasets = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/datasets', { getAuthHeaders });
      const list = res.datasets || [];
      setDatasets(list);
      if (list.length > 0 && !selected) {
        selectDataset(list[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  const selectDataset = async (ds) => {
    setSelected(ds);
    try {
      const res = await apiRequest(`/datasets/${ds.id}`, { getAuthHeaders });
      setDetail(res);
    } catch {
      setDetail({ dataset: ds, posts: [], storageLogs: [] });
    }
  };

  useEffect(() => {
    loadDatasets();
  }, []);

  const activeDs = detail?.dataset || selected;

  return (
    <Layout
      title="HDFS Storage Simulation"
      subtitle="Simulated Hadoop Distributed File System (NameNode, DataNode blocks & 3x replication)"
    >
      {/* Clear Simulation Label */}
      <div className="mb-6 p-4 rounded-xl bg-electric-500/10 border border-electric-400/30 flex items-start gap-3 text-xs text-sky-100">
        <Info className="w-4 h-4 text-cyancloud-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-cyancloud-400">HDFS Workflow Simulation:</span> This module simulates
          Hadoop HDFS block partitioning (25 records/block) and 3x DataNode replication in JavaScript alongside
          Firebase/backend persistence. Connect a real Hadoop NameNode WebHDFS endpoint in production to replace the
          simulator.
        </div>
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-cyancloud-400" />
          HDFS Namespace Directory (`/user/hadoop/social_media/datasets`)
        </h2>
        <button onClick={loadDatasets} disabled={loading} className="btn-secondary">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {datasets.length === 0 && !loading ? (
        <div className="glass-card p-10 text-center text-sm text-slate-400">
          No datasets stored in simulated HDFS yet. Import a dataset in Data Collection first.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Dataset List */}
          <div className="space-y-3">
            {datasets.map((ds) => (
              <button
                key={ds.id}
                onClick={() => selectDataset(ds)}
                className={`w-full text-left p-4 rounded-xl border transition-colors ${
                  activeDs?.id === ds.id
                    ? 'bg-electric-500/15 border-cyancloud-400/50'
                    : 'glass-card hover:border-sky-400/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-white truncate">{ds.fileName}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                    {ds.status}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-cyancloud-400 truncate mt-1">
                  {ds.hdfsPath}
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{ds.recordCount} records</span>
                  <span>{formatBytes(ds.sizeBytes)}</span>
                  <span>{ds.blockCount || 1} blocks</span>
                </div>
              </button>
            ))}
          </div>

          {/* Block Distribution, Replication & Logs */}
          <div className="lg:col-span-2 space-y-6">
            {activeDs && (
              <>
                <div className="glass-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-bold text-white text-sm">{activeDs.name}</h3>
                      <p className="text-xs font-mono text-cyancloud-400">{activeDs.hdfsPath}</p>
                    </div>
                    <div className="text-right text-xs text-slate-400">
                      <div>Replication Factor: <span className="text-white font-mono">{activeDs.replicationFactor || 3}x</span></div>
                      <div>Stored: {new Date(activeDs.createdAt).toLocaleString()}</div>
                    </div>
                  </div>

                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-cyancloud-400" />
                    Simulated Data Blocks & DataNode Distribution
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {(activeDs.blocks || []).map((blk) => (
                      <div
                        key={blk.blockId}
                        className="p-3.5 rounded-lg bg-navy-950/80 border border-sky-500/20 text-xs"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-mono font-semibold text-white">{blk.blockId}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                            {blk.replicationStatus}
                          </span>
                        </div>
                        <div className="text-slate-400 space-y-0.5 mb-2">
                          <div>Records: <span className="text-slate-200 font-mono">{blk.recordRange}</span></div>
                          <div>Size: <span className="text-slate-200 font-mono">{formatBytes(blk.sizeBytes)}</span></div>
                          <div>Checksum: <span className="text-slate-300 font-mono">{blk.checksum}</span></div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(blk.replicas || []).map((rep, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-navy-800 border border-sky-500/25 text-[10px] font-mono text-cyancloud-400"
                            >
                              <Server className="w-2.5 h-2.5" />
                              {rep.nodeId}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Storage Activity Logs */}
                <div className="glass-card p-5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                    Storage Activity Logs
                  </h4>
                  {detail?.storageLogs?.length ? (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {detail.storageLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-2.5 rounded-lg bg-navy-950/70 border border-sky-500/15 text-xs flex items-center justify-between gap-3"
                        >
                          <div>
                            <span className="font-mono text-cyancloud-400 mr-2">{log.blockId}</span>
                            <span className="text-slate-300">{log.details}</span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 shrink-0">{log.node}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No storage logs recorded for this dataset.</p>
                  )}
                </div>

                {/* Dataset Records Preview */}
                <div className="glass-card p-5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-cyancloud-400" />
                    Stored Records ({detail?.posts?.length || 0})
                  </h4>
                  <div className="overflow-x-auto max-h-64 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-navy-950/80 text-slate-400 sticky top-0">
                        <tr>
                          <th className="px-3 py-2">Platform</th>
                          <th className="px-3 py-2">User</th>
                          <th className="px-3 py-2">Content</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sky-500/15">
                        {(detail?.posts || []).map((p) => (
                          <tr key={p.id}>
                            <td className="px-3 py-2 text-cyancloud-400">{p.platform}</td>
                            <td className="px-3 py-2 text-slate-300">@{p.username}</td>
                            <td className="px-3 py-2 text-slate-200">{p.content}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
