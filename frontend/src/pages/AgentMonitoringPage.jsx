import React, { useEffect, useState } from 'react';
import {
  Bot,
  Play,
  CheckCircle2,
  Languages,
  MessageSquareWarning,
  HeartHandshake,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const AGENT_ROSTER = [
  { stage: 1, name: 'Agent 1: Data Extraction', role: 'CSV / XLSX / JSON / PDF column extraction' },
  { stage: 2, name: 'Agent 2: Data Cleaning', role: 'Empty removal, deduplication & audit log' },
  { stage: 3, name: 'Agent 3: Language Detection', role: 'English, Tamil, Tanglish & Mixed detection' },
  { stage: 4, name: 'Agent 4: Sentiment Analysis', role: '4-class NLP + optional OpenRouter LLM' },
  { stage: 5, name: 'Agent 5: Validation', role: '1:1 check, ambiguous flagging & audit' },
  { stage: 6, name: 'Agent 6: Analytics', role: 'CSAT, frequent words & complaint insights' },
  { stage: 7, name: 'Agent 7: Supervisor', role: 'Orchestration, retries & invariant check' },
];

export default function AgentMonitoringPage() {
  const { getAuthHeaders } = useAuth();
  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState('ALL');
  const [useOpenRouter, setUseOpenRouter] = useState(false);
  const [running, setRunning] = useState(false);
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/datasets', { getAuthHeaders })
      .then((res) => {
        const list = res.datasets || [];
        setDatasets(list);
        if (list.length > 0) setSelectedDatasetId(list[0].id);
      })
      .catch(() => {});
  }, []);

  const handleRunPipeline = async () => {
    setRunning(true);
    setError('');
    try {
      const res = await apiRequest('/agents/run', {
        method: 'POST',
        body: { datasetId: selectedDatasetId, useOpenRouter },
        getAuthHeaders,
      });
      setSession(res.session);
    } catch (err) {
      setError(err.message || 'Multi-agent pipeline execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const summary = session?.analytics?.summary;

  return (
    <Layout
      title="AI Multi-Agent Monitoring"
      subtitle="Supervisor orchestration across 7 specialized agents, language analysis, and customer insights"
    >
      {/* Controls */}
      <div className="glass-card p-5 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex-1 min-w-[240px]">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Dataset</label>
          <select
            value={selectedDatasetId}
            onChange={(e) => setSelectedDatasetId(e.target.value)}
            className="input-field"
          >
            <option value="ALL">All Collected Datasets</option>
            {datasets.map((ds) => (
              <option key={ds.id} value={ds.id}>
                {ds.name} ({ds.recordCount} records)
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-300 pb-2 cursor-pointer">
          <input
            type="checkbox"
            checked={useOpenRouter}
            onChange={(e) => setUseOpenRouter(e.target.checked)}
            className="rounded border-sky-500/40 bg-navy-950"
          />
          <span>Use OpenRouter LLM (Server-Side API Key)</span>
        </label>
        <button onClick={handleRunPipeline} disabled={running} className="btn-primary px-6 py-2.5">
          <Play className="w-4 h-4" />
          {running ? 'Running 7 Agents...' : 'Run 7-Agent Pipeline'}
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* 7 Agent Roster */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {AGENT_ROSTER.map((ag) => {
          const log = session?.agentLogs?.find((l) => l.stage === ag.stage);
          return (
            <div key={ag.stage} className="glass-card p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-cyancloud-400" />
                  {ag.name}
                </span>
                {log && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
              </div>
              <p className="text-[11px] text-slate-400">{ag.role}</p>
              {log && (
                <div className="mt-2 pt-2 border-t border-sky-500/15 text-[11px] font-mono text-cyancloud-400">
                  {log.durationMs}ms · {log.status}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {session && summary && (
        <div className="space-y-6">
          {/* Customer Satisfaction & Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Verified Predictions"
              value={summary.totalComments}
              subtitle={`1:1 Match: ${session.validation.oneToOneVerified ? 'Yes' : 'No'}`}
              icon={CheckCircle2}
              accent="text-emerald-400"
            />
            <StatCard
              title="Customer Satisfaction (CSAT)"
              value={`${summary.csatScore}%`}
              subtitle={`Net Sentiment: ${summary.netSentimentScore}%`}
              icon={HeartHandshake}
              accent="text-cyancloud-400"
            />
            <StatCard
              title="Flagged Ambiguous"
              value={session.validation.ambiguousFlaggedCount}
              subtitle="Reviewed by Validation Agent"
              icon={Activity}
              accent="text-amber-400"
            />
            <StatCard
              title="Duplicates / Empty Removed"
              value={session.cleaning.removedAuditLog?.length || 0}
              subtitle="Logged by Cleaning Agent"
              icon={MessageSquareWarning}
              accent="text-electric-300"
            />
          </div>

          {/* Language Analysis + Frequent Words + Complaints */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                <Languages className="w-4 h-4 text-cyancloud-400" />
                Language Analysis
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={session.analytics.languageBreakdown || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                    <XAxis dataKey="language" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0a1628', borderColor: '#1e3a5f', color: '#fff' }} />
                    <Bar dataKey="count" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-white mb-3">Most Frequent Words</h3>
              <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                {(session.analytics.frequentWords || []).map((w) => (
                  <div key={w.word} className="flex justify-between p-2 rounded bg-navy-950/70 border border-sky-500/15">
                    <span className="font-mono text-slate-200">{w.word}</span>
                    <span className="font-mono text-cyancloud-400">{w.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-red-300 mb-3">Common Complaints</h3>
              <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                {(session.analytics.commonComplaints || []).map((c) => (
                  <div key={c.issue} className="flex justify-between p-2 rounded bg-navy-950/70 border border-red-500/20">
                    <span className="font-mono text-red-200">{c.issue}</span>
                    <span className="font-mono text-red-400">{c.count}</span>
                  </div>
                ))}
                {!session.analytics.commonComplaints?.length && (
                  <p className="text-slate-400">No recurring complaint keywords detected.</p>
                )}
              </div>
            </div>
          </div>

          {/* Agent Execution Logs */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-bold text-white mb-3">Agent Execution Logs (Session {session.sessionId})</h3>
            <div className="space-y-2 text-xs">
              {session.agentLogs.map((log, i) => (
                <div key={i} className="p-3 rounded-lg bg-navy-950/70 border border-sky-500/15 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-semibold text-cyancloud-400 mr-2">{log.agent}</span>
                    <span className="text-slate-300">{log.details}</span>
                  </div>
                  <span className="font-mono text-emerald-300">{log.durationMs} ms</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
