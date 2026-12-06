import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquareText,
  SmilePlus,
  Frown,
  MinusCircle,
  HelpCircle,
  CheckCircle2,
  Percent,
  RefreshCw,
  PlusCircle,
  Cpu,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function DashboardPage() {
  const { getAuthHeaders } = useAuth();
  const [data, setData] = useState(null);
  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState('AUTO');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = async (dsId = selectedDatasetId) => {
    setLoading(true);
    setError('');
    try {
      const dsRes = await apiRequest('/datasets', { getAuthHeaders });
      const list = dsRes.datasets || [];
      setDatasets(list);

      let effectiveId = dsId;
      if (dsId === 'AUTO') {
        effectiveId = list.length > 0 ? list[0].id : 'ALL';
        setSelectedDatasetId(effectiveId);
      }

      const qs = effectiveId && effectiveId !== 'ALL' ? `?datasetId=${effectiveId}` : '';
      const res = await apiRequest(`/analytics${qs}`, { getAuthHeaders });
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics(selectedDatasetId);
  }, [selectedDatasetId]);

  const totals = data?.totals || {
    totalPosts: 0,
    processedRecords: 0,
    positiveCount: 0,
    negativeCount: 0,
    neutralCount: 0,
    uncertainCount: 0,
    positivePercentage: 0,
    negativePercentage: 0,
    neutralPercentage: 0,
    uncertainPercentage: 0,
    avgConfidence: 0,
    completionPercentage: 0,
  };

  return (
    <Layout
      title="Main Analytics Dashboard"
      subtitle="Real-time overview of collected social media records and MapReduce sentiment output"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/collect" className="btn-primary">
            <PlusCircle className="w-4 h-4" /> Collect / Import Data
          </Link>
          <Link to="/mapreduce" className="btn-secondary">
            <Cpu className="w-4 h-4" /> Run MapReduce Job
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedDatasetId}
            onChange={(e) => setSelectedDatasetId(e.target.value)}
            className="input-field py-2 w-auto min-w-[220px]"
          >
            <option value="ALL">All Collected Datasets</option>
            {datasets.map((ds) => (
              <option key={ds.id} value={ds.id}>
                {ds.name} ({ds.recordCount} records)
              </option>
            ))}
          </select>
          <button onClick={() => loadAnalytics(selectedDatasetId)} disabled={loading} className="btn-secondary">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Total Comments Processed"
          value={totals.processedRecords}
          subtitle={`${totals.totalPosts} valid comments collected (${totals.completionPercentage}%)`}
          icon={CheckCircle2}
          accent="text-cyancloud-400"
        />
        <StatCard
          title="Positive Comments"
          value={totals.positiveCount}
          subtitle={`${totals.positivePercentage || 0}% of processed`}
          icon={SmilePlus}
          accent="text-emerald-400"
        />
        <StatCard
          title="Negative Comments"
          value={totals.negativeCount}
          subtitle={`${totals.negativePercentage || 0}% of processed`}
          icon={Frown}
          accent="text-red-400"
        />
        <StatCard
          title="Neutral Comments"
          value={totals.neutralCount}
          subtitle={`${totals.neutralPercentage || 0}% of processed`}
          icon={MinusCircle}
          accent="text-sky-300"
        />
        <StatCard
          title="Uncertain Comments"
          value={totals.uncertainCount || 0}
          subtitle={`${totals.uncertainPercentage || 0}% mixed/ambiguous`}
          icon={HelpCircle}
          accent="text-amber-400"
        />
        <StatCard
          title="Avg Confidence Score"
          value={`${Math.round((totals.avgConfidence || 0) * 100)}%`}
          subtitle="Overall NLP prediction confidence"
          icon={Percent}
          accent="text-electric-300"
        />
      </div>

      {totals.totalPosts === 0 && !loading ? (
        <div className="glass-card p-10 text-center">
          <h3 className="text-lg font-bold text-white mb-2">No Social Media Data Collected Yet</h3>
          <p className="text-sm text-slate-400 max-w-lg mx-auto mb-5">
            Start by adding posts manually, uploading a CSV dataset, or loading one of our curated sample
            datasets in the Data Collection module.
          </p>
          <Link to="/collect" className="btn-primary">
            <PlusCircle className="w-4 h-4" /> Go to Data Collection
          </Link>
        </div>
      ) : (
        <>
          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
            {/* Pie Chart */}
            <div className="glass-card p-5">
              <h3 className="font-semibold text-white text-sm mb-4">Sentiment Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data?.distribution || []}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={4}
                    >
                      {(data?.distribution || []).map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0a1628',
                        borderColor: '#1e3a5f',
                        color: '#f8fafc',
                        borderRadius: '8px',
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Sentiment Trend Line Chart */}
            <div className="glass-card p-5 lg:col-span-2">
              <h3 className="font-semibold text-white text-sm mb-4">Sentiment Trend Over Time</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data?.dailyTrends || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0a1628',
                        borderColor: '#1e3a5f',
                        color: '#f8fafc',
                        borderRadius: '8px',
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="Positive" stroke="#10b981" strokeWidth={2} />
                    <Line type="monotone" dataKey="Negative" stroke="#ef4444" strokeWidth={2} />
                    <Line type="monotone" dataKey="Neutral" stroke="#38bdf8" strokeWidth={2} />
                    <Line type="monotone" dataKey="Uncertain" stroke="#f59e0b" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Daily Post Collection Bar Chart */}
          <div className="glass-card p-5 mb-6">
            <h3 className="font-semibold text-white text-sm mb-4">Daily Post Collection Volume</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.dailyTrends || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0a1628',
                      borderColor: '#1e3a5f',
                      color: '#f8fafc',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="total" name="Total Collected Posts" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bottom Grid: Individual Comment Analysis Table + Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="glass-card p-5 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-white text-sm">
                  Individual Comment Analysis Table ({data?.latestProcessedPosts?.length || 0} records)
                </h3>
                <span className="text-[11px] font-mono text-cyancloud-400">
                  Original Comment Text Preserved
                </span>
              </div>
              {data?.latestProcessedPosts?.length ? (
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-navy-950/80 text-slate-400 sticky top-0 font-mono">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Platform</th>
                        <th className="px-3 py-2">Original Comment</th>
                        <th className="px-3 py-2">Sentiment</th>
                        <th className="px-3 py-2">Confidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-500/15">
                      {data.latestProcessedPosts.map((post, idx) => (
                        <tr key={post.id}>
                          <td className="px-3 py-2 font-mono text-slate-400">{idx + 1}</td>
                          <td className="px-3 py-2 text-cyancloud-400">{post.platform}</td>
                          <td className="px-3 py-2 text-slate-200 max-w-md">{post.content}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`px-2 py-0.5 rounded font-medium ${
                                post.sentiment === 'Positive'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : post.sentiment === 'Negative'
                                  ? 'bg-red-500/20 text-red-300'
                                  : post.sentiment === 'Uncertain'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-sky-500/20 text-sky-300'
                              }`}
                            >
                              {post.sentiment}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-300">
                            {post.confidence ? `${Math.round(post.confidence * 100)}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  No posts have been processed yet. Run MapReduce to classify collected posts.
                </p>
              )}
            </div>

            <div className="glass-card p-5">
              <h3 className="font-semibold text-white text-sm mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyancloud-400" />
                Recent System Activity
              </h3>
              {data?.recentActivity?.length ? (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {data.recentActivity.map((act) => (
                    <div
                      key={act.id}
                      className="p-3 rounded-lg bg-navy-950/70 border border-sky-500/15 text-xs flex items-start justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono text-[11px] text-electric-300">{act.action}</span>
                        <p className="text-slate-300 mt-0.5">{act.details}</p>
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {new Date(act.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No recent activity recorded yet.</p>
              )}
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
