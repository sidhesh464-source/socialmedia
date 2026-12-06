import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function ResultsReportsPage() {
  const { getAuthHeaders } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = async (jobId = '') => {
    setLoading(true);
    try {
      const qs = jobId ? `?jobId=${jobId}` : '';
      const res = await apiRequest(`/reports${qs}`, { getAuthHeaders });
      setJobs(res.jobs || []);
      setReport(res.report || null);
      if (!jobId && res.report?.job?.id) {
        setSelectedJobId(res.report.job.id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  const handleJobChange = (id) => {
    setSelectedJobId(id);
    loadReport(id);
  };

  const exportCsv = () => {
    if (!report?.job) return;
    const job = report.job;
    const rows = [
      ['Metric', 'Value'],
      ['Job ID', job.id],
      ['Dataset Name', job.datasetName],
      ['Collected Records', job.totalRecords],
      ['Processed Records', job.processedRecords],
      ['Positive Count', job.positiveCount],
      ['Negative Count', job.negativeCount],
      ['Neutral Count', job.neutralCount],
      ['Uncertain Count', job.uncertainCount || 0],
      ['Positive %', `${job.positivePercentage}%`],
      ['Negative %', `${job.negativePercentage}%`],
      ['Neutral %', `${job.neutralPercentage}%`],
      ['Uncertain %', `${job.uncertainPercentage || 0}%`],
      ['Avg Confidence', `${Math.round((job.avgConfidence || 0) * 100)}%`],
      ['Processing Time (ms)', job.processingTimeMs],
      ['Overall Sentiment', job.overallSentiment],
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentiment_report_${job.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    if (!report?.job) return;
    const job = report.job;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Hadoop-Based Social Media Sentiment Analysis Report', 14, 18);
    doc.setFontSize(10);
    doc.text(`Job ID: ${job.id} | Dataset: ${job.datasetName}`, 14, 26);
    doc.text(`Generated: ${new Date(report.generatedAt).toLocaleString()}`, 14, 32);

    autoTable(doc, {
      startY: 38,
      head: [['Metric', 'Value']],
      body: [
        ['Total Collected Records', String(job.totalRecords)],
        ['Total Processed Records', String(job.processedRecords)],
        ['Positive Posts', `${job.positiveCount} (${job.positivePercentage}%)`],
        ['Negative Posts', `${job.negativeCount} (${job.negativePercentage}%)`],
        ['Neutral Posts', `${job.neutralCount} (${job.neutralPercentage}%)`],
        ['Uncertain Posts', `${job.uncertainCount || 0} (${job.uncertainPercentage || 0}%)`],
        ['Avg Confidence', `${Math.round((job.avgConfidence || 0) * 100)}%`],
        ['Processing Time', `${job.processingTimeMs} ms`],
        ['Overall Sentiment', job.overallSentiment],
      ],
    });

    if (job.mapperSample?.length) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 10,
        head: [['Platform', 'User', 'Sentiment', 'Cleaned Post']],
        body: job.mapperSample.slice(0, 20).map((m) => [
          m.platform,
          `@${m.username}`,
          m.key,
          m.cleanedText.slice(0, 70),
        ]),
      });
    }

    doc.save(`sentiment_report_${job.id}.pdf`);
  };

  const job = report?.job;

  return (
    <Layout
      title="Results & Reports"
      subtitle="Final MapReduce sentiment reports with CSV and PDF export"
    >
      <div className="glass-card p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-[240px]">
          <label className="text-xs font-medium text-slate-300 shrink-0">Select Job:</label>
          <select
            value={selectedJobId}
            onChange={(e) => handleJobChange(e.target.value)}
            className="input-field max-w-md"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.datasetName} ({j.id}) — {new Date(j.createdAt).toLocaleString()}
              </option>
            ))}
          </select>
        </div>
        {job && (
          <div className="flex items-center gap-2.5">
            <button onClick={exportCsv} className="btn-secondary">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" /> Export CSV
            </button>
            <button onClick={exportPdf} className="btn-primary">
              <Download className="w-4 h-4" /> Export PDF
            </button>
          </div>
        )}
      </div>

      {!job && !loading ? (
        <div className="glass-card p-10 text-center text-sm text-slate-400">
          No completed MapReduce reports yet. Run a MapReduce job to generate your first report.
        </div>
      ) : job ? (
        <div className="space-y-6">
          <div className="glass-card p-6">
            <h2 className="text-base font-bold text-white mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-cyancloud-400" />
              Final Processing Summary — {job.datasetName}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="p-3.5 rounded-lg bg-navy-950/70 border border-sky-500/15">
                <div className="text-slate-400">Collected Records</div>
                <div className="text-xl font-bold text-white font-mono mt-1">{job.totalRecords}</div>
              </div>
              <div className="p-3.5 rounded-lg bg-navy-950/70 border border-sky-500/15">
                <div className="text-slate-400">Processed Records</div>
                <div className="text-xl font-bold text-cyancloud-400 font-mono mt-1">{job.processedRecords}</div>
              </div>
              <div className="p-3.5 rounded-lg bg-navy-950/70 border border-sky-500/15">
                <div className="text-slate-400">Processing Time</div>
                <div className="text-xl font-bold text-electric-300 font-mono mt-1">{job.processingTimeMs} ms</div>
              </div>
              <div className="p-3.5 rounded-lg bg-navy-950/70 border border-sky-500/15">
                <div className="text-slate-400">Overall Sentiment</div>
                <div className="text-sm font-bold text-emerald-300 mt-2">{job.overallSentiment}</div>
              </div>
            </div>
          </div>

          {/* Reducer & Mapper Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-white mb-3">Reducer Output</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-3 rounded bg-emerald-500/10 border border-emerald-500/20">
                  <span>Positive</span>
                  <span className="font-mono text-emerald-300">{job.positiveCount} ({job.positivePercentage}%)</span>
                </div>
                <div className="flex justify-between p-3 rounded bg-red-500/10 border border-red-500/20">
                  <span>Negative</span>
                  <span className="font-mono text-red-300">{job.negativeCount} ({job.negativePercentage}%)</span>
                </div>
                <div className="flex justify-between p-3 rounded bg-sky-500/10 border border-sky-500/20">
                  <span>Neutral</span>
                  <span className="font-mono text-sky-300">{job.neutralCount} ({job.neutralPercentage}%)</span>
                </div>
                <div className="flex justify-between p-3 rounded bg-amber-500/10 border border-amber-500/20">
                  <span>Uncertain</span>
                  <span className="font-mono text-amber-300">{job.uncertainCount || 0} ({job.uncertainPercentage || 0}%)</span>
                </div>
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-white mb-3">Dataset Details</h3>
              {report.dataset ? (
                <div className="space-y-2 text-xs text-slate-300">
                  <div>File Name: <span className="font-mono text-white">{report.dataset.fileName}</span></div>
                  <div>HDFS Sim Path: <span className="font-mono text-cyancloud-400">{report.dataset.hdfsPath}</span></div>
                  <div>Blocks Allocated: <span className="font-mono text-white">{report.dataset.blockCount}</span></div>
                  <div>Replication: <span className="font-mono text-white">{report.dataset.replicationFactor}x</span></div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Aggregated across all collected datasets.</p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </Layout>
  );
}
