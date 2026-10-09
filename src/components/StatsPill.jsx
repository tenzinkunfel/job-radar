import React from 'react';
import { Database, Zap, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured } from '../supabaseClient';

export default function StatsPill({ latencyMs = 4, verifiedCount = 0, source = 'PostGIS' }) {
  const isCloudSupabase = isSupabaseConfigured();

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-panel shadow-glass text-[11px] font-semibold text-slate-300 border border-white/10 pointer-events-auto">
      <div className="flex items-center gap-1 text-emerald-400">
        <Zap className="w-3 h-3 animate-pulse" />
        <span>{latencyMs}ms</span>
      </div>

      <span className="text-slate-600">•</span>

      <div className="flex items-center gap-1">
        <Database className="w-3 h-3 text-sky-400" />
        <span>{isCloudSupabase ? 'Supabase PostGIS' : 'Spatial PostGIS Engine'}</span>
      </div>

      <span className="text-slate-600">•</span>

      <div className="flex items-center gap-1 text-emerald-300">
        <ShieldCheck className="w-3 h-3 text-emerald-400" />
        <span>{verifiedCount} Verified</span>
      </div>
    </div>
  );
}
