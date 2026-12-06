import React, { useState } from 'react';
import { BrainCircuit, Sparkles, Info, Play, Languages, ShieldCheck } from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function SentimentEnginePage() {
  const { getAuthHeaders } = useAuth();
  const [sampleText, setSampleText] = useState('The product is not bad at all, but the delivery was disappointing 😕');
  const [output, setOutput] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTest = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setOutput(null);
    try {
      const response = await apiRequest('/ai/analyze-text', {
        method: 'POST',
        body: { text: sampleText },
        getAuthHeaders,
      });
      setOutput(response.analysis);
    } catch (err) {
      setError(err.message || 'AI analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const sentimentStyle = output?.key === 'Positive'
    ? 'bg-emerald-500/20 text-emerald-300'
    : output?.key === 'Negative'
      ? 'bg-red-500/20 text-red-300'
      : output?.key === 'Uncertain'
        ? 'bg-amber-500/20 text-amber-300'
        : 'bg-sky-500/20 text-sky-300';

  return (
    <Layout title="AI Sentiment Classification Engine" subtitle="OpenRouter multilingual AI classification with independent review and validation agents">
      <div className="mb-6 p-4 rounded-xl bg-navy-900/90 border border-cyancloud-500/30 flex items-start gap-3 text-xs text-slate-300">
        <Info className="w-4 h-4 text-cyancloud-400 shrink-0 mt-0.5" />
        <div><span className="font-semibold text-white">AI method:</span> This tester calls the authenticated Node.js backend and OpenRouter. It does not use the old browser-side keyword classifier. Confidence is model-reported and is not a measured accuracy score.</div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleTest} className="glass-card p-6 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2"><BrainCircuit className="w-5 h-5 text-cyancloud-400" /> Comment Tester</h2>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Social media comment</label>
            <textarea rows={7} maxLength={5000} value={sampleText} onChange={(event) => setSampleText(event.target.value)} className="input-field resize-y" placeholder="Paste a comment in English, Tamil or Tanglish..." />
            <div className="text-right text-[11px] text-slate-500 mt-1">{sampleText.length}/5000</div>
          </div>
          <button type="submit" disabled={loading || !sampleText.trim()} className="btn-primary px-5 py-2.5 w-full justify-center">
            <Play className="w-4 h-4" /> {loading ? 'AI agents analyzing...' : 'Analyze with AI Agents'}
          </button>
          {error && <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-xs">{error}</div>}
        </form>

        <div className="glass-card p-6 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2"><Sparkles className="w-5 h-5 text-amber-400" /> AI Prediction</h2>
          {!output && !loading && <div className="min-h-48 flex items-center justify-center text-center text-sm text-slate-500">Your AI classification and explanation will appear here.</div>}
          {loading && <div className="min-h-48 flex flex-col items-center justify-center gap-3 text-sm text-cyancloud-300"><BrainCircuit className="w-8 h-8 animate-pulse" /> Running language, sentiment and validation agents...</div>}
          {output && <div className="space-y-4">
            <div className="flex items-center justify-between gap-3"><span className="text-xs text-slate-400">Predicted sentiment</span><span className={`px-3 py-1 rounded-full text-xs font-bold ${sentimentStyle}`}>{output.key}</span></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-navy-950/70"><div className="text-[11px] text-slate-500">Model confidence</div><div className="text-xl font-bold text-white mt-1">{Math.round((output.confidence || 0) * 100)}%</div></div>
              <div className="p-3 rounded-lg bg-navy-950/70"><div className="text-[11px] text-slate-500">Detected language</div><div className="text-sm font-bold text-white mt-2 flex items-center gap-1"><Languages className="w-4 h-4 text-cyancloud-400" />{output.language}</div></div>
            </div>
            <div className="p-3 rounded-lg bg-navy-950/70"><div className="text-[11px] text-slate-500 mb-1">AI explanation</div><p className="text-sm text-slate-200">{output.rationale}</p></div>
            <div className="flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Review: {output.reviewStatus || 'Not required'} {output.sarcasmDetected ? ' · Possible sarcasm detected' : ''}</div>
          </div>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
        {[
          ['Language & Sentiment Agent', 'Multilingual comment understanding'],
          ['Independent Review Agent', 'Rechecks uncertain predictions'],
          ['Validation Agent', 'Checks the returned label and confidence'],
        ].map(([title, description]) => <div key={title} className="glass-card p-4"><div className="text-xs font-bold text-white">{title}</div><div className="text-[11px] text-slate-500 mt-1">{description}</div></div>)}
      </div>
    </Layout>
  );
}
