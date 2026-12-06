import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Cpu, Play, CheckCircle2, ArrowRight, Clock, Layers } from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const PIPELINE_STAGES = [
  { id: 1, title: '1. Read Records', desc: 'Load the selected Firebase dataset' },
  { id: 2, title: '2. Data Quality Agent', desc: 'Validate comments and record IDs' },
  { id: 3, title: '3. Language & Sentiment Agent', desc: 'Classify comments through OpenRouter' },
  { id: 4, title: '4. Review & Validation Agents', desc: 'Recheck uncertain and validate every result' },
  { id: 5, title: '5. Shuffle & Sort', desc: 'Group verified sentiment labels' },
  { id: 6, title: '6. Analytics Agent', desc: 'Calculate counts and percentages' },
  { id: 7, title: '7. Supervisor & Save', desc: 'Verify totals and persist final results' },
];

export default function MapReducePage() {
  const { getAuthHeaders } = useAuth();
  const [searchParams] = useSearchParams();

  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState(
    searchParams.get('datasetId') || 'ALL'
  );
  const [activeStage, setActiveStage] = useState(0);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const paramId = searchParams.get('datasetId');
    if (paramId) setSelectedDatasetId(paramId);
  }, [searchParams]);

  useEffect(() => {
    apiRequest('/datasets', { getAuthHeaders })
      .then((res) => {
        const list = res.datasets || [];
        setDatasets(list);
        if (!searchParams.get('datasetId') && list.length > 0 && selectedDatasetId === 'ALL') {
          setSelectedDatasetId(list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const handleRunMapReduce = async () => {
    setRunning(true);
    setError('');
    setResult(null);

    try {
      // Stage indicators mirror the backend multi-agent workflow.
      for (let s = 1; s <= 4; s++) {
        setActiveStage(s);
        await new Promise((r) => setTimeout(r, 300));
      }

      const res = await apiRequest('/mapreduce/run', {
        method: 'POST',
        body: { datasetId: selectedDatasetId },
        getAuthHeaders,
      });

      setActiveStage(5);
      await new Promise((r) => setTimeout(r, 150));
      setActiveStage(6);
      await new Promise((r) => setTimeout(r, 150));
      setActiveStage(7);
      setResult(res);
    } catch (err) {
      setError(err.message || 'MapReduce execution failed.');
      setActiveStage(0);
    } finally {
      setRunning(false);
    }
  };

  return (
    <Layout
      title="Module 2: MapReduce Processing"
      subtitle="OpenRouter-powered multi-agent sentiment analysis with validated MapReduce aggregation"
    >
      {/* Controls */}
      <div className="glass-card p-5 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex-1 min-w-[240px]">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Target Dataset
          </label>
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
        <button onClick={handleRunMapReduce} disabled={running} className="btn-primary px-6 py-2.5">
          <Play className="w-4 h-4" />
          {running ? 'Executing MapReduce...' : 'Execute MapReduce Job'}
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Visual Pipeline Animation */}
      <div className="glass-card p-6 mb-6">
        <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyancloud-400" />
          MapReduce Execution Workflow
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {PIPELINE_STAGES.map((stage) => {
            const isDone = activeStage > stage.id || (!running && activeStage === 7);
            const isActive = running && activeStage === stage.id;
            return (
              <motion.div
                key={stage.id}
                animate={{
                  scale: isActive ? 1.03 : 1,
                  borderColor: isDone
                    ? 'rgba(16, 185, 129, 0.5)'
                    : isActive
                    ? 'rgba(34, 211, 238, 0.8)'
                    : 'rgba(56, 189, 248, 0.2)',
                }}
                className={`p-3.5 rounded-xl border bg-navy-950/80 ${
                  isActive ? 'ring-2 ring-cyancloud-400/30' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-white">{stage.title}</span>
                  {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-400">{stage.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>

      {result && (
        <div className="space-y-6">
          {result.agentRun?.agents && (
            <div className="glass-card p-5">
              <div className="flex items-center justify-between mb-4"><h3 className="text-sm font-bold text-white">AI Agent Execution Trace</h3><span className="text-[11px] text-emerald-300">{result.agentRun.provider} · {result.agentRun.model}</span></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {result.agentRun.agents.map((agent) => (
                  <div key={agent.name} className="p-3 rounded-lg bg-navy-950/70 border border-sky-500/20">
                    <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-white">{agent.name}</span><span className="text-[10px] text-emerald-300">{agent.status}</span></div>
                    <div className="text-[11px] text-slate-400 mt-1">{agent.recordsProcessed ?? agent.validRecords ?? agent.validatedPredictions ?? agent.recordsReviewed ?? agent.recordsAggregated ?? agent.predictions ?? 0} records · {agent.durationMs} ms</div>
                  </div>
                ))}
              </div>
              <div className="text-[11px] text-slate-500 mt-3">Confidence values are model-reported estimates, not measured accuracy. Uncertain or conflicting predictions remain marked Uncertain.</div>
            </div>
          )}
          {/* Job Summary Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-card p-4">
              <div className="text-xs text-slate-400">Dataset Processed</div>
              <div className="text-sm font-bold text-white truncate mt-1">
                {result.job.datasetName}
              </div>
              <div className="text-[11px] font-mono text-emerald-400 mt-0.5">Status: Completed</div>
            </div>
            <div className="glass-card p-4">
              <div className="text-xs text-slate-400">Total Processed Records</div>
              <div className="text-lg font-bold text-white font-mono mt-1">
                {result.job.processedRecords}
              </div>
              <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                +{result.job.positiveCount} / {result.job.neutralCount} Neu / -{result.job.negativeCount} / ?{result.job.uncertainCount || 0}
              </div>
            </div>
            <div className="glass-card p-4">
              <div className="text-xs text-slate-400">Processing Time</div>
              <div className="text-lg font-bold text-cyancloud-400 font-mono mt-1 flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                {result.job.processingTimeMs} ms
              </div>
            </div>
            <div className="glass-card p-4">
              <div className="text-xs text-slate-400">Job ID</div>
              <div className="text-sm font-bold text-electric-300 font-mono mt-1.5">
                {result.job.id}
              </div>
            </div>
          </div>

          {/* Shuffle & Sort + Reducer Output */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyancloud-400" />
                Shuffle & Sort Grouping
              </h3>
              <div className="space-y-2.5 text-xs">
                {Object.entries(result.shuffleSummary || {}).map(([key, count]) => (
                  <div
                    key={key}
                    className="p-3 rounded-lg bg-navy-950/70 border border-sky-500/20 flex items-center justify-between"
                  >
                    <span className="font-mono font-semibold text-white">Key: "{key}"</span>
                    <span className="font-mono text-cyancloud-400">
                      [{Array(Math.min(count, 5)).fill(1).join(', ')}
                      {count > 5 ? `, ... (${count} items)` : ''}]
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-white mb-3">Reducer Output (Aggregated)</h3>
              <div className="space-y-2.5 text-xs">
                {Object.values(result.reducerOutput || {}).map((row) => (
                  <div
                    key={row.sentiment}
                    className="p-3 rounded-lg bg-navy-950/70 border border-sky-500/20 flex items-center justify-between"
                  >
                    <span className="font-semibold text-white">{row.sentiment}</span>
                    <div className="font-mono text-right">
                      <span className="text-cyancloud-400 mr-3">{row.count} posts</span>
                      <span className="text-emerald-300">{row.percentage}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Intermediate Mapper Key-Value Outputs */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-bold text-white mb-3">
              Intermediate Mapper Key-Value Outputs ({(result.mapperOutputs || []).length} records)
            </h3>
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-navy-950/80 text-slate-400 sticky top-0 font-mono">
                  <tr>
                    <th className="px-3 py-2">Task ID</th>
                    <th className="px-3 py-2">Emit (Key, Value)</th>
                    <th className="px-3 py-2">Confidence</th>
                    <th className="px-3 py-2">Language</th>
                    <th className="px-3 py-2">Platform</th>
                    <th className="px-3 py-2">Post Text</th>
                    <th className="px-3 py-2">AI Explanation / Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-500/15">
                  {(result.mapperOutputs || []).slice(0, 500).map((m) => (
                    <tr key={m.mapTaskId}>
                      <td className="px-3 py-2 font-mono text-slate-400">{m.mapTaskId}</td>
                      <td className="px-3 py-2 font-mono">
                        <span
                          className={
                            m.key === 'Positive'
                              ? 'text-emerald-300'
                              : m.key === 'Negative'
                              ? 'text-red-300'
                              : m.key === 'Uncertain'
                              ? 'text-amber-300'
                              : 'text-sky-300'
                          }
                        >
                          ({m.key}, {m.value})
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-300">{Math.round((m.confidence || 0) * 100)}%</td>
                      <td className="px-3 py-2 text-slate-300">{m.language || '—'}</td>
                      <td className="px-3 py-2 text-cyancloud-400">{m.platform}</td>
                      <td className="px-3 py-2 text-slate-200 max-w-md truncate">{m.cleanedText}</td>
                      <td className="px-3 py-2 text-slate-300 max-w-sm">{m.rationale || '—'} {m.reviewStatus === 'conflicting_predictions' ? ' · Review conflict' : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
