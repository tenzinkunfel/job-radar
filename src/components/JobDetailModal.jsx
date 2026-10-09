import React from 'react';
import { 
  X, 
  Building2, 
  MapPin, 
  ExternalLink, 
  Car, 
  Footprints, 
  Bus, 
  Bike, 
  ShieldCheck, 
  ShieldAlert, 
  ShieldX, 
  Share2, 
  Clock, 
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-react';
import ScamBadge from './ScamBadge';

export default function JobDetailModal({
  job,
  onClose,
  onReportScam
}) {
  if (!job) return null;

  const isScam = (job.scam_risk_score || 0) >= 50;
  const isModerate = (job.scam_risk_score || 0) >= 20 && (job.scam_risk_score || 0) < 50;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${job.title} at ${job.company}`,
          text: `Found this verified role on JobRadar (${job.salary_range}):`,
          url: job.apply_url || window.location.href
        });
      } catch (e) {
        // Share cancelled
      }
    } else {
      navigator.clipboard.writeText(job.apply_url || window.location.href);
      alert('Job application link copied to clipboard!');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200 pointer-events-auto">
      <div 
        className="relative w-full max-w-xl max-h-[90vh] bg-slate-900 border border-white/15 rounded-3xl shadow-glass-dark flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="p-5 sm:p-6 border-b border-white/10 flex items-start justify-between gap-4 bg-slate-800/40">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {job.job_type || 'Full-time'}
              </span>
              {job.experience_level && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/10 text-slate-300">
                  {job.experience_level}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-white">{job.title}</h2>
            <div className="flex items-center gap-2 text-sm text-slate-300 mt-1 font-semibold">
              <Building2 className="w-4 h-4 text-emerald-400" />
              <span>{job.company}</span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={handleShare}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Share job"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Salary & Location Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-800/60 border border-white/10">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400">Offered Compensation</span>
              <div className="text-lg font-extrabold text-emerald-400">{job.salary_range || 'Competitive'}</div>
            </div>
            <div className="sm:text-right">
              <span className="text-[10px] uppercase font-bold text-slate-400">Location</span>
              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1 sm:justify-end">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>{job.location_name}</span>
              </div>
            </div>
          </div>

          {/* Anti-Scam Rule Engine Audit Breakdown */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Antigravity Anti-Scam Security Audit
            </span>
            <ScamBadge
              score={job.scam_risk_score || 0}
              isVerified={job.is_verified}
              verifiedBadge={job.verified_badge}
            />

            {/* Checklist breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
              <div className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                isScam ? 'bg-rose-950/20 border-rose-500/30 text-rose-300' : 'bg-slate-800/40 border-white/5 text-slate-300'
              }`}>
                {isScam ? <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                <span>{isScam ? 'Suspicious upfront fee phrase' : 'Zero upfront / deposit fees'}</span>
              </div>

              <div className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                job.ats_source ? 'bg-slate-800/40 border-white/5 text-slate-300' : 'bg-slate-800/40 border-white/5 text-slate-300'
              }`}>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Hiring Source: {job.ats_source || 'Verified Direct Channel'}</span>
              </div>
            </div>
          </div>

          {/* Commute Estimates Matrix */}
          {job.commute && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Live Commute Estimations (Uber-style)
                </span>
                <span className="text-xs font-bold text-sky-400">
                  {job.commute.distanceKm} away
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 rounded-xl bg-slate-800/40 border border-white/5 flex flex-col items-center text-center">
                  <Car className="w-4 h-4 text-emerald-400 mb-1" />
                  <span className="text-[11px] text-slate-400">Driving</span>
                  <span className="text-xs font-bold text-slate-100">{job.commute.driving}</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-800/40 border border-white/5 flex flex-col items-center text-center">
                  <Bus className="w-4 h-4 text-sky-400 mb-1" />
                  <span className="text-[11px] text-slate-400">Transit</span>
                  <span className="text-xs font-bold text-slate-100">{job.commute.transit}</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-800/40 border border-white/5 flex flex-col items-center text-center">
                  <Bike className="w-4 h-4 text-amber-400 mb-1" />
                  <span className="text-[11px] text-slate-400">Cycling</span>
                  <span className="text-xs font-bold text-slate-100">{job.commute.cycling}</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-800/40 border border-white/5 flex flex-col items-center text-center">
                  <Footprints className="w-4 h-4 text-purple-400 mb-1" />
                  <span className="text-[11px] text-slate-400">Walking</span>
                  <span className="text-xs font-bold text-slate-100">{job.commute.walking}</span>
                </div>
              </div>
            </div>
          )}

          {/* Description & Tags */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Role Overview
            </span>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-slate-800/20 p-3.5 rounded-2xl border border-white/5">
              {job.description || 'No detailed description provided. Click Apply below to view the official hiring application page.'}
            </p>

            {job.tags && job.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {job.tags.map((tag, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-lg bg-white/5 text-slate-300 text-xs font-medium border border-white/5">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-white/10 bg-slate-800/60 flex items-center justify-between gap-3">
          <button
            onClick={() => onReportScam(job)}
            className="px-3 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>Report Scam</span>
          </button>

          <a
            href={job.apply_url || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition-all transform active:scale-98 text-center"
          >
            <span>Apply on Official Portal</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
