import React, { useEffect, useState } from 'react';
import { Filter, RefreshCw, ThumbsUp, ThumbsDown, Hash } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const PLATFORMS = ['ALL', 'X', 'Instagram', 'YouTube', 'Facebook', 'Other'];

export default function AnalyticsPage() {
  const { getAuthHeaders } = useAuth();
  const [platform, setPlatform] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (platform !== 'ALL') params.set('platform', platform);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const res = await apiRequest(`/analytics?${params.toString()}`, { getAuthHeaders });
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [platform, startDate, endDate]);

  const totals = data?.totals || {
    positivePercentage: 0,
    negativePercentage: 0,
    neutralPercentage: 0,
    processedRecords: 0,
  };

  const overallLabel =
    totals.positiveCount > totals.negativeCount
      ? 'Predominantly Positive'
      : totals.negativeCount > totals.positiveCount
      ? 'Predominantly Negative'
      : 'Balanced / Neutral';

  return (
    <Layout
      title="Sentiment Analytics"
      subtitle="Platform-wise comparisons, daily sentiment trends, and keyword intelligence"
    >
      {/* Filters */}
      <div className="glass-card p-4 mb-6 flex flex-wrap items-end gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-cyancloud-400 mr-2 pb-2">
          <Filter className="w-4 h-4" /> Filters:
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Platform</label>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="input-field py-2"
          >
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>{p === 'ALL' ? 'All Platforms' : p}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field py-2"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-field py-2"
          />
        </div>
        <button
          onClick={() => {
            setPlatform('ALL');
            setStartDate('');
            setEndDate('');
          }}
          className="btn-secondary py-2"
        >
          Reset
        </button>
        <button onClick={loadAnalytics} disabled={loading} className="btn-secondary py-2 ml-auto">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Summary Percentages */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <StatCard title="Positive Sentiment" value={`${totals.positivePercentage}%`} accent="text-emerald-400" />
        <StatCard title="Negative Sentiment" value={`${totals.negativePercentage}%`} accent="text-red-400" />
        <StatCard title="Neutral Sentiment" value={`${totals.neutralPercentage}%`} accent="text-sky-300" />
        <StatCard title="Uncertain" value={`${totals.uncertainPercentage || 0}%`} accent="text-amber-400" />
        <StatCard title="Overall Summary" value={overallLabel} subtitle={`${totals.processedRecords} processed`} accent="text-cyancloud-400" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Platform-Wise Sentiment Comparison</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.platformComparison || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                <XAxis dataKey="platform" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0a1628', borderColor: '#1e3a5f', color: '#fff' }} />
                <Legend />
                <Bar dataKey="Positive" fill="#10b981" />
                <Bar dataKey="Negative" fill="#ef4444" />
                <Bar dataKey="Neutral" fill="#38bdf8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Daily Sentiment Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.dailyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0a1628', borderColor: '#1e3a5f', color: '#fff' }} />
                <Legend />
                <Line type="monotone" dataKey="Positive" stroke="#10b981" strokeWidth={2} />
                <Line type="monotone" dataKey="Negative" stroke="#ef4444" strokeWidth={2} />
                <Line type="monotone" dataKey="Neutral" stroke="#38bdf8" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Keywords & Top Posts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Hash className="w-4 h-4 text-cyancloud-400" />
            Most Frequent Keywords
          </h3>
          {data?.topKeywords?.length ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topKeywords} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <YAxis type="category" dataKey="keyword" stroke="#94a3b8" fontSize={11} width={85} />
                  <Tooltip contentStyle={{ backgroundColor: '#0a1628', borderColor: '#1e3a5f', color: '#fff' }} />
                  <Bar dataKey="count" fill="#22d3ee" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Run MapReduce to extract keyword frequencies.</p>
          )}
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-emerald-300 mb-3 flex items-center gap-2">
            <ThumbsUp className="w-4 h-4" /> Top Positive Posts
          </h3>
          <div className="space-y-2.5 text-xs">
            {(data?.topPositivePosts || []).map((p) => (
              <div key={p.id} className="p-3 rounded-lg bg-navy-950/70 border border-emerald-500/20">
                <div className="text-emerald-300 font-semibold mb-1">
                  {p.platform} · @{p.username} (Score: +{p.score})
                </div>
                <p className="text-slate-300">{p.cleanedContent || p.content}</p>
              </div>
            ))}
            {!data?.topPositivePosts?.length && <p className="text-slate-400">No positive posts yet.</p>}
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-red-300 mb-3 flex items-center gap-2">
            <ThumbsDown className="w-4 h-4" /> Top Negative Posts
          </h3>
          <div className="space-y-2.5 text-xs">
            {(data?.topNegativePosts || []).map((p) => (
              <div key={p.id} className="p-3 rounded-lg bg-navy-950/70 border border-red-500/20">
                <div className="text-red-300 font-semibold mb-1">
                  {p.platform} · @{p.username} (Score: {p.score})
                </div>
                <p className="text-slate-300">{p.cleanedContent || p.content}</p>
              </div>
            ))}
            {!data?.topNegativePosts?.length && <p className="text-slate-400">No negative posts yet.</p>}
          </div>
        </div>
      </div>
    </Layout>
  );
}
