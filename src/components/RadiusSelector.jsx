import React from 'react';
import { Radar } from 'lucide-react';

const RADIUS_OPTIONS = [
  { label: '2 km', meters: 2000 },
  { label: '5 km', meters: 5000 },
  { label: '10 km', meters: 10000 },
  { label: '25 km', meters: 25000 },
  { label: '50 km', meters: 50000 },
];

export default function RadiusSelector({ selectedRadius, onSelectRadius }) {
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-2xl glass-panel shadow-glass text-xs font-medium">
      <div className="flex items-center gap-1 px-2 py-1 text-slate-400">
        <Radar className="w-3.5 h-3.5 text-emerald-400 animate-spin" style={{ animationDuration: '6s' }} />
        <span className="hidden sm:inline font-semibold text-[11px] uppercase tracking-wider text-slate-300">Radius</span>
      </div>
      <div className="flex items-center gap-0.5">
        {RADIUS_OPTIONS.map((opt) => {
          const isActive = selectedRadius === opt.meters;
          return (
            <button
              key={opt.meters}
              onClick={() => onSelectRadius(opt.meters)}
              className={`px-2.5 py-1 rounded-xl transition-all duration-200 text-xs font-semibold ${
                isActive
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20 scale-105'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
