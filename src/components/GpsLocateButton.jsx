import React from 'react';
import { Crosshair, Loader2, Navigation } from 'lucide-react';

/**
 * Google Maps / Apple Maps style circular floating "Locate Me" button
 */
export default function GpsLocateButton({ onLocate, isLocating, accuracy, source }) {
  return (
    <div className="absolute right-4 bottom-32 sm:bottom-36 z-20 pointer-events-auto flex flex-col items-end gap-1.5">
      <button
        onClick={() => onLocate(true)}
        disabled={isLocating}
        aria-label="Locate Me"
        className={`group relative flex items-center justify-center w-12 h-12 rounded-full transition-all duration-300 shadow-xl active:scale-95 ${
          isLocating
            ? 'bg-blue-600 text-white ring-4 ring-blue-400/40 shadow-blue-500/50 scale-105 animate-pulse'
            : source === 'gps'
            ? 'bg-white hover:bg-slate-50 text-blue-600 border border-slate-200/80 shadow-black/20 ring-2 ring-blue-500/30'
            : 'bg-white hover:bg-slate-50 text-slate-800 hover:text-blue-600 border border-slate-200/80 shadow-black/20'
        }`}
        title="Locate Me (GPS / Wi-Fi / IP)"
      >
        {/* Subtle hover aura */}
        <span className="absolute inset-0 rounded-full bg-blue-500/15 opacity-0 group-hover:opacity-100 transition-opacity blur-sm pointer-events-none" />

        {isLocating ? (
          <Loader2 className="w-5 h-5 animate-spin text-white" />
        ) : (
          <Crosshair className="w-5 h-5 stroke-[2.3] transition-transform group-hover:scale-110 group-hover:rotate-45" />
        )}
      </button>

      {/* Accuracy Tooltip Badge */}
      {accuracy && !isLocating && (
        <span className="px-2 py-0.5 rounded-full bg-slate-900/90 backdrop-blur-md text-blue-300 text-[10px] font-bold border border-white/10 shadow-lg whitespace-nowrap">
          {source === 'gps' ? `GPS ±${accuracy}m` : `IP Location`}
        </span>
      )}
    </div>
  );
}
