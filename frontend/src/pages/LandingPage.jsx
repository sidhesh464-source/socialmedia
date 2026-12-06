import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Cloud,
  Database,
  HardDrive,
  Cpu,
  BrainCircuit,
  BarChart3,
  ArrowRight,
  CheckCircle2,
  Layers,
  Server,
  ShieldCheck,
  Mail,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ARCHITECTURE_STEPS = [
  'Social Media Data',
  'Data Collection',
  'HDFS Storage',
  'MapReduce Processing',
  'Sentiment Classification',
  'Results Dashboard',
  'User / Analyst',
];

const TECH_STACK = [
  { name: 'React.js + Tailwind CSS', role: 'Responsive Cloud Dashboard UI' },
  { name: 'Node.js + Express.js', role: 'REST API & Processing Server' },
  { name: 'JavaScript MapReduce', role: 'Mapper, Shuffle/Sort & Reducer Engine' },
  { name: 'HDFS Workflow Simulator', role: 'Block Splitting & 3x Replication Model' },
  { name: 'Firebase Auth & Firestore', role: 'Cloud Authentication & Persistence' },
  { name: 'Recharts + Framer Motion', role: 'Interactive Visualizations & Transitions' },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-navy-950/90 backdrop-blur-md border-b border-sky-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-electric-500/20 border border-electric-400/40 flex items-center justify-center text-cyancloud-400">
              <Cloud className="w-5 h-5" />
            </div>
            <span className="font-bold text-white tracking-tight">Hadoop Sentiment Cloud</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
            <a href="#about" className="hover:text-cyancloud-400 transition-colors">About</a>
            <a href="#architecture" className="hover:text-cyancloud-400 transition-colors">Architecture</a>
            <a href="#modules" className="hover:text-cyancloud-400 transition-colors">Modules</a>
            <a href="#tech" className="hover:text-cyancloud-400 transition-colors">Tech Stack</a>
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard" className="btn-primary">
                Open Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">Sign In</Link>
                <Link to="/register" className="btn-primary">Get Started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-4xl mx-auto text-center"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-navy-900 border border-sky-500/30 text-cyancloud-400 text-xs font-mono mb-6">
            <Server className="w-3.5 h-3.5" />
            <span>Distributed Storage & Parallel Processing Simulation</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Hadoop-Based Social Media Sentiment Analysis
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Transform large-scale social media data into meaningful insights using distributed storage and parallel processing.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link to={user ? '/dashboard' : '/register'} className="btn-primary px-6 py-3 text-base">
              Launch Analytics Platform <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/login" className="btn-secondary px-6 py-3 text-base">
              Analyst / Admin Login
            </Link>
          </div>
        </motion.div>
      </section>

      {/* About & Objectives */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-2 gap-6">
        <div className="glass-card p-7">
          <h2 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyancloud-400" />
            About the Project
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Modern organizations generate millions of unstructured social media posts daily across X, Instagram,
            YouTube, and Facebook. This platform demonstrates how a Hadoop-style architecture collects, cleans,
            partitions into HDFS-simulated blocks, processes via JavaScript MapReduce (Mapper, Shuffle & Sort,
            Reducer), and visualizes actionable sentiment intelligence in real time.
          </p>
        </div>
        <div className="glass-card p-7">
          <h2 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            Project Objectives
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-cyancloud-400 shrink-0 mt-0.5" />
              <span>Collect, validate, deduplicate, and normalize multi-platform social media records.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-cyancloud-400 shrink-0 mt-0.5" />
              <span>Simulate HDFS distributed block allocation and 3x DataNode replication logs.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-cyancloud-400 shrink-0 mt-0.5" />
              <span>Execute genuine JavaScript MapReduce sentiment classification with negation handling.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-cyancloud-400 shrink-0 mt-0.5" />
              <span>Deliver interactive Recharts analytics, role-based access control, and CSV/PDF reports.</span>
            </li>
          </ul>
        </div>
      </section>

      {/* System Architecture */}
      <section id="architecture" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="glass-card p-7 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-2">System Architecture Pipeline</h2>
          <p className="text-sm text-slate-400 mb-6">
            End-to-end big data workflow from raw social media ingestion to analyst reporting.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {ARCHITECTURE_STEPS.map((step, idx) => (
              <React.Fragment key={step}>
                <div className="px-4 py-3 rounded-lg bg-navy-800 border border-sky-500/30 text-sm font-semibold text-white shadow-sm">
                  <span className="text-[11px] font-mono text-cyancloud-400 block">Stage {idx + 1}</span>
                  {step}
                </div>
                {idx < ARCHITECTURE_STEPS.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-cyancloud-400 shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>

      {/* Modules */}
      <section id="modules" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="glass-card p-6">
          <Database className="w-6 h-6 text-cyancloud-400 mb-3" />
          <h3 className="font-bold text-white mb-2">Module 1: Data Collection & HDFS</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Manual entry, CSV upload, and curated sample datasets with automatic deduplication, text cleaning,
            and simulated HDFS block distribution across virtual DataNodes.
          </p>
        </div>
        <div className="glass-card p-6">
          <Cpu className="w-6 h-6 text-electric-300 mb-3" />
          <h3 className="font-bold text-white mb-2">Module 2: MapReduce Processing</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Interactive Mapper, Shuffle & Sort, and Reducer stages implemented in JavaScript with live
            intermediate key-value pair inspection and timing metrics.
          </p>
        </div>
        <div className="glass-card p-6">
          <BrainCircuit className="w-6 h-6 text-emerald-400 mb-3" />
          <h3 className="font-bold text-white mb-2">Sentiment Classification</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Configurable keyword-lexicon classifier supporting Positive, Negative, and Neutral labels,
            negation flipping, and mixed-sentiment scoring.
          </p>
        </div>
        <div className="glass-card p-6">
          <BarChart3 className="w-6 h-6 text-amber-400 mb-3" />
          <h3 className="font-bold text-white mb-2">Analytics Preview</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Real-time pie charts, daily trend lines, platform comparisons, keyword frequencies, and one-click
            CSV and PDF report exports.
          </p>
        </div>
      </section>

      {/* Tech Stack */}
      <section id="tech" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <h2 className="text-xl font-bold text-white mb-6">Technology Stack</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {TECH_STACK.map((t) => (
            <div key={t.name} className="glass-card p-5 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-cyancloud-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-sm text-white">{t.name}</div>
                <div className="text-xs text-slate-400 mt-0.5">{t.role}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer / Contact */}
      <footer className="border-t border-sky-500/20 mt-12 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            <span className="font-semibold text-slate-200">Hadoop-Based Social Media Sentiment Analysis</span> — Cloud & Big Data Engineering Project
          </div>
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-cyancloud-400" />
            <span>contact@hadoop-sentiment-demo.local</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
