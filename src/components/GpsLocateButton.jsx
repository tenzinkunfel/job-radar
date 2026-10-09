import React from 'react';
import { LocateFixed, Loader2 } from 'lucide-react';

/**
 * Apple Maps / Uber style floating GPS Locate Button
 * Matches the user's target crosshairs icon
 */
export default function GpsLocateButton({ onLocate, isLocating, accuracy }) {
  return (
    <div className="absolute right-4 bottom-32 sm:bottom-36 z-20 pointer-events-auto">
      <button
        onClick={onLocate}
        disabled={isLocating}
        aria-label="Locate my position"
        className={`group relative flex items-center justify-center w-12 h-12 rounded-2xl transition-all duration-300 shadow-2xl active:scale-95 ${
          isLocating
            ? 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-500/40 shadow-emerald-500/50 scale-105'
            : 'bg-white/95 hover:bg-white text-slate-900 hover:text-emerald-600 border border-black/10 shadow-black/30'
        }`}
        title="Accurate Location (GPS)"
      >
        {/* Glow effect on hover */}
        <span className="absolute inset-0 rounded-2xl bg-emerald-400/20 opacity-0 group-hover:opacity-100 transition-opacity blur-sm pointer-events-none" />

        {isLocating ? (
          <Loader2 className="w-6 h-6 animate-spin text-slate-950" />
        ) : (
          <LocateFixed className="w-6 h-6 stroke-[2.2] transition-transform group-hover:scale-110" />
        )}
      </button>

      {/* Accuracy Tooltip */}
      {accuracy && !isLocating && (
        <span className="absolute right-14 top-1/2 -translate-y-1/2 px-2 py-1 rounded-lg bg-slate-900/90 text-emerald-400 text-[10px] font-bold border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-lg">
          ±{accuracy}m GPS Accuracy
        </span>
      )}
    </div>
  );
}
