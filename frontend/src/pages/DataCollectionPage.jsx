import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  Upload,
  CheckCircle2,
  AlertCircle,
  Clock,
  Loader2,
  Info,
  Cpu,
} from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { parseBrowserFile, detectColumns } from '../services/cloudEngine';

const PLATFORMS = ['X', 'Instagram', 'YouTube', 'Facebook', 'Other'];

const STATUS_BADGES = {
  Pending: { color: 'bg-slate-500/20 text-slate-300 border-slate-500/30', icon: Clock },
  Collecting: { color: 'bg-electric-500/20 text-cyancloud-400 border-electric-400/40', icon: Loader2 },
  Completed: { color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', icon: CheckCircle2 },
  Failed: { color: 'bg-red-500/20 text-red-300 border-red-500/30', icon: AlertCircle },
};

export default function DataCollectionPage() {
  const { getAuthHeaders } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // Collection status indicator
  const [collectionStatus, setCollectionStatus] = useState('Pending');
  const [statusMessage, setStatusMessage] = useState('Ready to collect or import social media records.');
  const [lastImportedDataset, setLastImportedDataset] = useState(null);

  // Manual form state
  const [platform, setPlatform] = useState('X');
  const [username, setUsername] = useState('');
  const [content, setContent] = useState('');
  const [postTimestamp, setPostTimestamp] = useState(
    new Date().toISOString().slice(0, 16)
  );
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // CSV / Excel / PDF / JSON upload state
  const [csvName, setCsvName] = useState('');
  const [csvFile, setCsvFile] = useState(null);
  const [detectedColumns, setDetectedColumns] = useState([]);
  const [commentColumn, setCommentColumn] = useState('');
  const [platformColumn, setPlatformColumn] = useState('');
  const [usernameColumn, setUsernameColumn] = useState('');
  const [previewRows, setPreviewRows] = useState([]);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [csvSubmitting, setCsvSubmitting] = useState(false);

  const handleFileSelect = async (file) => {
    setCsvFile(file || null);
    setDetectedColumns([]);
    setCommentColumn('');
    setPlatformColumn('');
    setUsernameColumn('');
    setPreviewRows([]);
    if (!file) return;

    try {
      const { records } = await parseBrowserFile(file);
      const { columns, detectedCommentColumn } = detectColumns(records);
      setDetectedColumns(columns);
      setCommentColumn(detectedCommentColumn || columns[0] || '');
      setPreviewRows(records.slice(0, 3));
      setCollectionStatus('Pending');
      setStatusMessage(
        `Loaded "${file.name}" (${records.length} rows). Confirm the comment column below and click Import.`
      );
    } catch (err) {
      setCollectionStatus('Failed');
      setStatusMessage(err.message || 'Could not preview file.');
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !content.trim()) {
      setCollectionStatus('Failed');
      setStatusMessage('Username and post content are required.');
      return;
    }

    setManualSubmitting(true);
    setCollectionStatus('Collecting');
    setStatusMessage('Validating, cleaning, and storing post...');
    try {
      await apiRequest('/posts', {
        method: 'POST',
        body: {
          platform,
          username: username.trim(),
          content: content.trim(),
          postTimestamp: new Date(postTimestamp).toISOString(),
        },
        getAuthHeaders,
      });
      setCollectionStatus('Completed');
      setStatusMessage(`Stored ${platform} post from @${username.trim()} into dataset.`);
      setUsername('');
      setContent('');
    } catch (err) {
      setCollectionStatus('Failed');
      setStatusMessage(err.message || 'Failed to collect post.');
    } finally {
      setManualSubmitting(false);
    }
  };

  const handleCsvUpload = async (e) => {
    e.preventDefault();
    if (!csvFile) {
      setCollectionStatus('Failed');
      setStatusMessage('Please select a CSV, Excel (.xlsx/.xls), or PDF file to upload.');
      return;
    }

    setCsvSubmitting(true);
    setCollectionStatus('Collecting');
    setStatusMessage(`Parsing "${csvFile.name}", removing duplicates, and simulating HDFS blocks...`);
    try {
      if (replaceExisting) {
        await apiRequest('/datasets', { method: 'DELETE', getAuthHeaders });
      }
      const formData = new FormData();
      formData.append('file', csvFile);
      formData.append('name', csvName.trim() || csvFile.name.replace(/\.(csv|xlsx|xls|pdf|json)$/i, ''));
      const ext = csvFile.name.split('.').pop()?.toLowerCase();
      const detectedType = ext === 'pdf' ? 'pdf' : ext === 'xlsx' || ext === 'xls' ? 'excel' : ext === 'json' ? 'json' : 'csv';
      formData.append('sourceType', detectedType);
      if (commentColumn) formData.append('commentColumn', commentColumn);
      if (platformColumn) formData.append('platformColumn', platformColumn);
      if (usernameColumn) formData.append('usernameColumn', usernameColumn);

      const res = await apiRequest('/datasets/import', {
        method: 'POST',
        body: formData,
        getAuthHeaders,
      });
      setCollectionStatus('Completed');
      setStatusMessage(
        `Imported ${res.importedCount} valid records (${res.duplicateCount} duplicates removed, ${res.invalidCount} skipped) to ${res.dataset.hdfsPath}.`
      );
      setLastImportedDataset(res.dataset);
      setCsvFile(null);
      setCsvName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setCollectionStatus('Failed');
      setStatusMessage(err.message || 'CSV import failed.');
    } finally {
      setCsvSubmitting(false);
    }
  };

  const StatusIcon = STATUS_BADGES[collectionStatus].icon;

  return (
    <Layout
      title="Module 1: Social Media Data Collection"
      subtitle="Collect posts manually, import CSV datasets, or load labeled sample datasets"
    >
      {/* Transparency Notice */}
      <div className="mb-5 p-4 rounded-xl bg-navy-900/90 border border-cyancloud-500/30 flex items-start gap-3 text-xs text-slate-300">
        <Info className="w-4 h-4 text-cyancloud-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-white">Real Data Mode:</span> Enter social media posts manually or
          upload your own CSV, Excel (`.xlsx`/`.xls`), or PDF (`.pdf`) dataset. All analytics and MapReduce results
          are computed strictly from your uploaded records.
        </div>
      </div>

      {/* Collection Status Indicator */}
      <div className="glass-card p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Collection Status:
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${STATUS_BADGES[collectionStatus].color}`}
          >
            <StatusIcon className={`w-3.5 h-3.5 ${collectionStatus === 'Collecting' ? 'animate-spin' : ''}`} />
            {collectionStatus}
          </span>
        </div>
        <p className="text-xs text-slate-300">{statusMessage}</p>
        {lastImportedDataset && (
          <button
            type="button"
            onClick={() => navigate(`/mapreduce?datasetId=${lastImportedDataset.id}`)}
            className="btn-primary py-1.5 px-3 text-xs"
          >
            <Cpu className="w-3.5 h-3.5" />
            Analyze "{lastImportedDataset.name}" Now
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Manual Entry Form */}
        <div className="glass-card p-6">
          <h2 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-cyancloud-400" />
            Add Social Media Post Manually
          </h2>
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Platform</label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="input-field"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. cloud_analyst"
                  className="input-field"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Date & Time</label>
              <input
                type="datetime-local"
                value={postTimestamp}
                onChange={(e) => setPostTimestamp(e.target.value)}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Post Content</label>
              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Enter social media post text..."
                className="input-field"
                required
              />
            </div>

            <button type="submit" disabled={manualSubmitting} className="btn-primary w-full">
              <PlusCircle className="w-4 h-4" />
              {manualSubmitting ? 'Validating & Storing...' : 'Collect & Store Post'}
            </button>
          </form>
        </div>

        {/* CSV, Excel, PDF & JSON Dataset Import */}
        <div className="glass-card p-6">
          <h2 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <Upload className="w-5 h-5 text-electric-300" />
            Import Dataset (CSV, Excel, PDF, JSON)
          </h2>
          <p className="text-xs text-slate-400 mb-3">
            Upload a <code className="text-cyancloud-400">.csv</code>, <code className="text-cyancloud-400">.xlsx/.xls</code>,{' '}
            <code className="text-cyancloud-400">.pdf</code>, or <code className="text-cyancloud-400">.json</code> file.
            You can preview and manually select the comment/text column before importing.
          </p>

          <div className="mb-4 p-3 rounded-lg bg-navy-950/70 border border-sky-500/20 text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-cyancloud-400">Recommended Table Top Headers:</span>{' '}
              <code className="text-white">platform</code>, <code className="text-white">username</code>,{' '}
              <code className="text-white">comment</code>, <code className="text-white">date</code>
            </div>
            <button
              type="button"
              onClick={() => {
                const csv = 'platform,username,comment,date\nX,alex_m,"Love this app, very fast and helpful!",2026-12-06\nInstagram,priya_k,"Not good at all, crashes often",2026-12-06\nYouTube,sam_dev,"Delivered on Tuesday afternoon",2026-12-06\n';
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'social_comments_template.csv';
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="px-2.5 py-1 rounded bg-navy-800 hover:bg-navy-700 text-cyancloud-400 border border-sky-500/30 font-medium"
            >
              Download CSV Template
            </button>
          </div>
          <form onSubmit={handleCsvUpload} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Dataset Name</label>
              <input
                type="text"
                value={csvName}
                onChange={(e) => setCsvName(e.target.value)}
                placeholder="e.g. Product Launch Social Feed"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Select File (CSV, Excel, PDF, or JSON)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls,.pdf,.json,text/csv,application/pdf,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-electric-500/20 file:text-cyancloud-400 hover:file:bg-electric-500/30 cursor-pointer"
              />
            </div>

            {detectedColumns.length > 0 && (
              <div className="p-3.5 rounded-lg bg-navy-950/80 border border-sky-500/25 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-cyancloud-400 font-semibold mb-1">
                      Comment / Text Column *
                    </label>
                    <select
                      value={commentColumn}
                      onChange={(e) => setCommentColumn(e.target.value)}
                      className="input-field py-1.5 text-xs"
                    >
                      {detectedColumns.map((col) => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Platform Column (opt)</label>
                    <select
                      value={platformColumn}
                      onChange={(e) => setPlatformColumn(e.target.value)}
                      className="input-field py-1.5 text-xs"
                    >
                      <option value="">Auto-detect</option>
                      {detectedColumns.map((col) => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Username Column (opt)</label>
                    <select
                      value={usernameColumn}
                      onChange={(e) => setUsernameColumn(e.target.value)}
                      className="input-field py-1.5 text-xs"
                    >
                      <option value="">Auto-detect</option>
                      {detectedColumns.map((col) => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {previewRows.length > 0 && commentColumn && (
                  <div className="pt-2 border-t border-sky-500/15">
                    <span className="text-[11px] text-slate-400 block mb-1">
                      Preview from "{commentColumn}":
                    </span>
                    <ul className="space-y-1 text-[11px] text-slate-200">
                      {previewRows.map((r, i) => (
                        <li key={i} className="truncate">• {String(r[commentColumn] ?? '')}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="rounded border-sky-500/40 bg-navy-950 text-electric-500"
              />
              <span>Replace previous datasets (analyze only this uploaded file)</span>
            </label>

            <button type="submit" disabled={csvSubmitting || !csvFile} className="btn-primary w-full">
              <Upload className="w-4 h-4" />
              {csvSubmitting ? 'Importing to HDFS Sim...' : 'Import File & Simulate HDFS'}
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
