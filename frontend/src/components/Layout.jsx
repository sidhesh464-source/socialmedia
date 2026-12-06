import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Database,
  HardDrive,
  Cpu,
  BrainCircuit,
  BarChart3,
  FileSpreadsheet,
  History,
  User,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
  X,
  PlusCircle,
  Cloud,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Main Dashboard', icon: LayoutDashboard },
  { to: '/collect', label: 'Data Collection', icon: PlusCircle },
  { to: '/datasets', label: 'Dataset Management', icon: Database },
  { to: '/hdfs', label: 'HDFS Simulation', icon: HardDrive },
  { to: '/mapreduce', label: 'MapReduce Processing', icon: Cpu },
  { to: '/sentiment', label: 'Sentiment Engine', icon: BrainCircuit },
  { to: '/analytics', label: 'Analytics Dashboard', icon: BarChart3 },
  { to: '/reports', label: 'Results & Reports', icon: FileSpreadsheet },
  { to: '/history', label: 'Processing History', icon: History },
  { to: '/profile', label: 'User Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout({ children, title, subtitle }) {
  const { profile, isAdmin, isFirebaseConfigured, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-sky-500/20 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-electric-500/20 border border-electric-400/40 flex items-center justify-center text-cyancloud-400">
          <Cloud className="w-5 h-5" />
        </div>
        <div>
          <div className="font-bold text-sm text-white leading-tight">Hadoop Sentiment</div>
          <div className="text-[11px] text-cyancloud-400 font-mono">Big Data Platform</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-electric-500/20 text-cyancloud-400 border border-electric-400/30'
                    : 'text-slate-300 hover:bg-navy-800/70 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        {isAdmin && (
          <NavLink
            to="/admin"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                  : 'text-amber-200/80 hover:bg-navy-800/70 hover:text-amber-200'
              }`
            }
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Admin Panel</span>
          </NavLink>
        )}
      </nav>

      <div className="p-4 border-t border-sky-500/20 space-y-3">
        <div className="px-3 py-2 rounded-lg bg-navy-950/70 border border-sky-500/15">
          <div className="text-xs font-medium text-white truncate">{profile?.displayName || 'User'}</div>
          <div className="text-[11px] text-slate-400 truncate">{profile?.email}</div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-electric-500/20 text-electric-300 font-semibold">
              {profile?.role || 'analyst'}
            </span>
            <span
              className={`text-[10px] font-mono ${
                isFirebaseConfigured ? 'text-emerald-400' : 'text-cyancloud-400'
              }`}
            >
              {isFirebaseConfigured ? 'Firebase Cloud' : 'Local Sim Mode'}
            </span>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-red-300 hover:bg-red-500/10 border border-red-500/20 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-navy-900/90 border-r border-sky-500/20 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 bg-navy-900 border-r border-sky-500/20 h-full z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-navy-950/85 backdrop-blur-md border-b border-sky-500/20 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-navy-800 text-slate-200 hover:text-white"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-white truncate">{title}</h1>
              {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-full bg-navy-900 border border-sky-500/25 text-cyancloud-400">
            <span className="w-2 h-2 rounded-full bg-cyancloud-400 animate-pulse" />
            <span>HDFS & MapReduce Engine Ready</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
