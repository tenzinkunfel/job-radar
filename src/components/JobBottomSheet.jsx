import React, { useState, useRef } from 'react';
import { 
  Building2, 
  MapPin, 
  Navigation, 
  Car, 
  Footprints, 
  Bus, 
  ChevronUp, 
  ChevronDown, 
  ExternalLink, 
  Sparkles, 
  ShieldAlert,
  Clock,
  Briefcase
} from 'lucide-react';
import ScamBadge from './ScamBadge';

export default function JobBottomSheet({
  jobs = [],
  selectedJob,
  onSelectJob,
  onOpenDetails,
  radiusMeters,
  onReportScam
}) {
  // Snap heights: 'peek' (~95px), 'half' (48vh), 'full' (86vh)
  const [snapState, setSnapState] = useState('half');
  const touchStartY = useRef(0);
  const touchStartTime = useRef(0);

  const handleTouchStart = (e) => {
    touchStartY.current = e.touches[0].clientY;
    touchStartTime.current = Date.now();
  };

  const handleTouchEnd = (e) => {
    const touchEndY = e.changedTouches[0].clientY;
    const diff = touchEndY - touchStartY.current;
    const timeDiff = Date.now() - touchStartTime.current;

    // Fast flick or drag threshold
    if (diff < -50 || (diff < -20 && timeDiff < 250)) {
      // Swiped UP
      if (snapState === 'peek') setSnapState('half');
      else if (snapState === 'half') setSnapState('full');
    } else if (diff > 50 || (diff > 20 && timeDiff < 250)) {
      // Swiped DOWN
      if (snapState === 'full') setSnapState('half');
      else if (snapState === 'half') setSnapState('peek');
    }
  };

  const cycleSnap = () => {
    if (snapState === 'peek') setSnapState('half');
    else if (snapState === 'half') setSnapState('full');
    else setSnapState('peek');
  };

  const heightClasses = {
    peek: 'h-24 sm:h-28',
    half: 'h-[46vh] sm:h-[50vh]',
    full: 'h-[86vh]'
  };

  const radiusKm = Math.round(radiusMeters / 1000);

  return (
    <div
      className={`fixed bottom-0 inset-x-0 mx-auto w-full max-w-2xl bg-slate-900/90 backdrop-blur-2xl border-t border-white/10 rounded-t-[32px] shadow-sheet transition-all duration-300 ease-out z-20 flex flex-col pointer-events-auto ${heightClasses[snapState]}`}
    >
      {/* Top Drag Handle & Summary Header */}
      <div
        className="w-full pt-3 pb-2 px-6 flex flex-col items-center cursor-pointer select-none"
        onClick={cycleSnap}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="w-12 h-1.5 rounded-full bg-slate-600/70 hover:bg-slate-400 transition-colors" />

        <div className="w-full mt-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
              <span>{jobs.length} Jobs in Radar</span>
              <span className="text-xs text-slate-400 font-normal">({radiusKm} km radius)</span>
            </h2>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <span className="hidden sm:inline">
              {snapState === 'full' ? 'Collapse' : snapState === 'half' ? 'Expand' : 'Open'}
            </span>
            {snapState === 'full' ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </div>
        </div>
      </div>

      {/* Jobs Scrollable Card Feed */}
      <div className="flex-1 overflow-y-auto px-4 pb-8 space-y-3">
        {jobs.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center justify-center text-slate-400">
            <Navigation className="w-10 h-10 text-slate-600 mb-2 animate-bounce" />
            <p className="text-sm font-semibold text-slate-300">No jobs found in this radius</p>
            <p className="text-xs text-slate-500 mt-1 max-w-xs">
              Try expanding your radius selector to 25km or 50km, or search for a different keyword or tech hub.
            </p>
          </div>
        ) : (
          jobs.map((job) => {
            const isSelected = selectedJob && selectedJob.id === job.id;
            const isScam = (job.scam_risk_score || 0) >= 50;

            return (
              <div
                key={job.id}
                onClick={() => onSelectJob(job)}
                className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-slate-800/90 border-emerald-500/70 shadow-lg shadow-emerald-950/40 ring-1 ring-emerald-500/40'
                    : isScam
                    ? 'bg-rose-950/20 hover:bg-rose-950/30 border-rose-500/30'
                    : 'bg-slate-800/40 hover:bg-slate-800/80 border-white/5'
                }`}
              >
                {/* Header: Title + Salary */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 line-clamp-1 group-hover:text-emerald-400">
                      {job.title}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-0.5 text-xs text-slate-300 font-medium">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>{job.company}</span>
                      {job.experience_level && (
                        <>
                          <span className="text-slate-600">•</span>
                          <span className="text-slate-400 text-[11px]">{job.experience_level}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-block px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-xs">
                      {job.salary_range || 'Competitive'}
                    </span>
                  </div>
                </div>

                {/* Location & Commute Estimates */}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-400 border-t border-white/5 pt-2">
                  <div className="flex items-center gap-1 text-slate-300">
                    <MapPin className="w-3 h-3 text-emerald-400" />
                    <span className="truncate max-w-[160px]">{job.location_name}</span>
                  </div>

                  {job.commute && (
                    <div className="flex items-center gap-2 text-slate-400 font-medium">
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20 font-semibold">
                        {job.commute.distanceKm}
                      </span>
                      <span className="flex items-center gap-0.5" title="Driving time">
                        <Car className="w-3 h-3 text-slate-400" />
                        <span>{job.commute.driving}</span>
                      </span>
                      <span className="flex items-center gap-0.5" title="Public transit">
                        <Bus className="w-3 h-3 text-slate-400" />
                        <span>{job.commute.transit}</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* Anti-Scam Badge & Action Footer */}
                <div className="mt-3 flex items-center justify-between gap-2">
                  <ScamBadge
                    score={job.scam_risk_score || 0}
                    isVerified={job.is_verified}
                    verifiedBadge={job.verified_badge}
                    compact={true}
                  />

                  <div className="flex items-center gap-2">
                    {isScam && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onReportScam(job);
                        }}
                        className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/20"
                      >
                        <ShieldAlert className="w-3 h-3" />
                        <span>Report</span>
                      </button>
                    )}

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenDetails(job);
                      }}
                      className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold flex items-center gap-1 transition-colors"
                    >
                      <span>View Details</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
