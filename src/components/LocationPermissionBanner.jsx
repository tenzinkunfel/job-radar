import React, { useState } from 'react';
import { Crosshair, MapPin, X, Navigation, ShieldCheck, AlertCircle, Sparkles } from 'lucide-react';

export default function LocationPermissionBanner({
  permissionState,
  source,
  onGrantGps,
  onOpenManualModal
}) {
  const [isDismissed, setIsDismissed] = useState(false);

  // If GPS is already granted and active, or user dismissed, don't show
  if (isDismissed || (source === 'gps' && permissionState === 'granted')) {
    return null;
  }

  return (
    <div className="w-full max-w-xl mx-auto px-1 z-40 pointer-events-auto animate-in fade-in slide-in-from-top-2 duration-300">
      <div className="p-3 rounded-2xl bg-gradient-to-r from-blue-950/90 via-slate-900/90 to-emerald-950/90 backdrop-blur-xl border border-blue-500/40 shadow-xl shadow-blue-950/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center shrink-0 mt-0.5">
            <Crosshair className="w-4 h-4 text-blue-400 animate-pulse" />
          </div>
          
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-white tracking-tight">
                {permissionState === 'denied' ? 'Location Blocked in Browser' : 'Enable Precise GPS Location'}
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/30">
                1-Click
              </span>
            </div>
            <p className="text-[11px] text-slate-300 line-clamp-1 mt-0.5">
              {permissionState === 'denied'
                ? 'Click the 🔒 icon in your browser address bar to allow location, or choose your area.'
                : 'Get accurate distance and Namma Metro / driving commute times to jobs.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
          {permissionState !== 'denied' ? (
            <button
              onClick={onGrantGps}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-blue-600/30 transition-all active:scale-95 whitespace-nowrap"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Allow GPS</span>
            </button>
          ) : null}

          <button
            onClick={onOpenManualModal}
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white text-xs font-semibold border border-white/10 transition-colors whitespace-nowrap"
          >
            <span>Set Area</span>
          </button>

          <button
            onClick={() => setIsDismissed(true)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            title="Dismiss banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
