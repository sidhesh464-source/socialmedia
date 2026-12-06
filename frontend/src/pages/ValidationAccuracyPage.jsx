import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, XCircle, Play } from 'lucide-react';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const LABELS = ['Positive', 'Negative', 'Neutral', 'Uncertain'];

export default function ValidationAccuracyPage() {
  const { getAuthHeaders } = useAuth();
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);

  const runEval = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/agents/evaluate', {
        method: 'POST',
        body: {},
        getAuthHeaders,
      });
      setEvaluation(res.evaluation);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runEval();
  }, []);

  return (
    <Layout
      title="Validation & Model Accuracy"
      subtitle="Precision, Recall, F1-Score, and Confusion Matrix on a manually labelled multilingual evaluation dataset"
    >
      <div className="flex justify-end mb-5">
        <button onClick={runEval} disabled={loading} className="btn-primary">
          <Play className="w-4 h-4" />
          {loading ? 'Evaluating...' : 'Re-Run Evaluation'}
        </button>
      </div>

      {evaluation && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Evaluation Accuracy"
              value={`${evaluation.accuracy}%`}
              subtitle={`${evaluation.correctCount} / ${evaluation.totalSamples} correct`}
              icon={Award}
              accent="text-emerald-400"
            />
            <StatCard
              title="Macro F1-Score"
              value={evaluation.macroF1}
              subtitle="Balanced across 4 classes"
              icon={CheckCircle2}
              accent="text-cyancloud-400"
            />
            <StatCard
              title="Test Cases Evaluated"
              value={evaluation.totalSamples}
              subtitle="EN + Tamil + Tanglish + Sarcasm + Emojis"
              accent="text-electric-300"
            />
          </div>

          {/* Per-Class Precision, Recall, F1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-white mb-4">Per-Class Precision, Recall & F1-Score</h3>
              <table className="w-full text-left text-xs">
                <thead className="bg-navy-950/80 text-slate-400 font-mono">
                  <tr>
                    <th className="px-3 py-2">Class</th>
                    <th className="px-3 py-2">Precision</th>
                    <th className="px-3 py-2">Recall</th>
                    <th className="px-3 py-2">F1-Score</th>
                    <th className="px-3 py-2">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-500/15 font-mono">
                  {LABELS.map((lbl) => {
                    const m = evaluation.perClassMetrics[lbl];
                    return (
                      <tr key={lbl}>
                        <td className="px-3 py-2.5 font-sans font-semibold text-white">{lbl}</td>
                        <td className="px-3 py-2.5 text-cyancloud-400">{m.precision}</td>
                        <td className="px-3 py-2.5 text-sky-300">{m.recall}</td>
                        <td className="px-3 py-2.5 text-emerald-300">{m.f1}</td>
                        <td className="px-3 py-2.5 text-slate-400">{m.support}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 4x4 Confusion Matrix */}
            <div className="glass-card p-5">
              <h3 className="text-sm font-bold text-white mb-4">Confusion Matrix (Actual Rows × Predicted Cols)</h3>
              <table className="w-full text-center text-xs font-mono">
                <thead className="bg-navy-950/80 text-slate-400">
                  <tr>
                    <th className="px-2 py-2 text-left">Actual \ Pred</th>
                    {LABELS.map((l) => (
                      <th key={l} className="px-2 py-2">{l.slice(0, 3)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-500/15">
                  {LABELS.map((actual) => (
                    <tr key={actual}>
                      <td className="px-2 py-2.5 text-left font-sans font-semibold text-white">{actual}</td>
                      {LABELS.map((pred) => {
                        const val = evaluation.confusionMatrix[actual][pred];
                        const isDiag = actual === pred;
                        return (
                          <td
                            key={pred}
                            className={`px-2 py-2.5 ${
                              isDiag
                                ? 'bg-emerald-500/15 text-emerald-300 font-bold'
                                : val > 0
                                ? 'bg-red-500/15 text-red-300'
                                : 'text-slate-500'
                            }`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sample-by-Sample Evaluation Details */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-bold text-white mb-3">Manually Labelled Evaluation Cases</h3>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-navy-950/80 text-slate-400 sticky top-0 font-mono">
                  <tr>
                    <th className="px-3 py-2">Comment</th>
                    <th className="px-3 py-2">Expected</th>
                    <th className="px-3 py-2">Predicted</th>
                    <th className="px-3 py-2">Confidence</th>
                    <th className="px-3 py-2">Match</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-500/15">
                  {evaluation.details.map((d) => (
                    <tr key={d.id}>
                      <td className="px-3 py-2 text-slate-200">{d.text}</td>
                      <td className="px-3 py-2 font-mono text-slate-300">{d.expected}</td>
                      <td className="px-3 py-2 font-mono text-cyancloud-400">{d.predicted}</td>
                      <td className="px-3 py-2 font-mono text-slate-300">{Math.round(d.confidence * 100)}%</td>
                      <td className="px-3 py-2">
                        {d.correct ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-400" />
                        )}
                      </td>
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
