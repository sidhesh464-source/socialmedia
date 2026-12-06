import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'text-cyancloud-400' }) {
  return (
    <div className="glass-card p-5 flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
        <p className="text-2xl sm:text-3xl font-bold text-white mt-1.5 font-mono">{value}</p>
        {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`p-2.5 rounded-lg bg-navy-800/80 border border-sky-500/20 ${accent}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
