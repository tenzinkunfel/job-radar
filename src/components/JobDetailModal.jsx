import React, { useEffect, useRef } from 'react';
import {
  X,
  Building2,
  MapPin,
  ExternalLink,
  Car,
  Footprints,
  Bus,
  Bike,
  ShieldAlert,
  Share2,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import ScamBadge from './ScamBadge';
import { animateModalEnter } from '../utils/motion';

export default function JobDetailModal({
  job,
  onClose,
  onReportScam
}) {
  const cardRef = useRef(null);

  useEffect(() => {
    if (!job) return;
    const anim = animateModalEnter(cardRef.current);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (anim && typeof anim.revert === 'function') anim.revert();
      else if (anim && typeof anim.pause === 'function') anim.pause();
    };
  }, [job?.id, onClose]);

  if (!job) return null;

  const isScam = (job.scam_risk_score || 0) >= 50;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${job.title} at ${job.company}`,
          text: `${job.title} at ${job.company}`,
          url: job.apply_url || window.location.href
        });
      } catch {
        // Share cancelled
      }
    } else {
      navigator.clipboard.writeText(job.apply_url || window.location.href);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 bg-[#0f0f10]/80 z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-auto"
      onClick={onClose}
    >
      <div
        ref={cardRef}
        className="relative w-full max-w-xl max-h-[90vh] bg-[#141415] border border-[#ededed]/[0.08] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#ededed]/[0.08] flex items-start justify-between gap-4 bg-[#0f0f10]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-2 text-xs font-mono text-[#a1a1a6]">
              <span>{job.job_type || 'Full-time'}</span>
              {job.experience_level && (
                <>
                  <span className="text-[#85858b]">·</span>
                  <span>{job.experience_level}</span>
                </>
              )}
            </div>
            <h2 className="text-lg font-medium text-[#ededed] leading-snug">{job.title}</h2>
            <div className="flex items-center gap-2 text-sm text-[#a1a1a6] mt-1.5">
              <Building2 className="w-4 h-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
              <span>{job.company}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={handleShare}
              className="p-2 rounded-lg text-[#85858b] hover:text-[#ededed] hover:bg-[#19191b] transition-colors duration-150 ease-unslop cursor-pointer"
              title="Share role"
            >
              <Share2 className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-[#85858b] hover:text-[#ededed] hover:bg-[#19191b] transition-colors duration-150 ease-unslop cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Compensation & location */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08]">
            <div>
              <span className="text-xs text-[#85858b] block">Compensation</span>
              <div className="text-base font-mono font-medium tabular-nums text-[#ededed] mt-0.5">
                {job.salary_range || 'Competitive'}
              </div>
            </div>
            <div className="sm:text-right">
              <span className="text-xs text-[#85858b] block">Location</span>
              <div className="text-[13px] text-[#ededed] flex items-center gap-1.5 sm:justify-end mt-0.5">
                <MapPin className="w-4 h-4 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                <span>{job.location_name}</span>
              </div>
            </div>
          </div>

          {/* Anti-scam audit */}
          <div className="space-y-2.5">
            <span className="text-xs font-medium text-[#a1a1a6] block">
              Verification audit
            </span>
            <ScamBadge
              score={job.scam_risk_score || 0}
              isVerified={job.is_verified}
              verifiedBadge={job.verified_badge}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08] flex items-center gap-2 text-[#a1a1a6]">
                {isScam ? (
                  <AlertTriangle className="w-4 h-4 text-[#e5484d] shrink-0" strokeWidth={1.5} />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                )}
                <span>
                  {Array.isArray(job.scam_flags) && job.scam_flags.length > 0
                    ? job.scam_flags[0]
                    : isScam
                    ? 'Suspicious upfront fee phrase'
                    : 'Zero upfront or deposit fees'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08] flex items-center gap-2 text-[#a1a1a6]">
                <CheckCircle2 className="w-4 h-4 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
                <span>Source: {job.ats_source || 'Direct portal'}</span>
              </div>
            </div>
          </div>

          {/* Commute estimates */}
          {job.commute && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#a1a1a6]">
                  Estimated commute
                </span>
                <span className="font-mono tabular-nums text-[#4cc38a]">
                  {job.commute.distanceKm} from landmark
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08] flex flex-col gap-1">
                  <Car className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                  <span className="text-xs text-[#85858b]">Driving</span>
                  <span className="text-sm font-mono font-medium tabular-nums text-[#ededed]">{job.commute.driving}</span>
                </div>

                <div className="p-3 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08] flex flex-col gap-1">
                  <Bus className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                  <span className="text-xs text-[#85858b]">Transit</span>
                  <span className="text-sm font-mono font-medium tabular-nums text-[#ededed]">{job.commute.transit}</span>
                </div>

                <div className="p-3 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08] flex flex-col gap-1">
                  <Bike className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                  <span className="text-xs text-[#85858b]">Cycling</span>
                  <span className="text-sm font-mono font-medium tabular-nums text-[#ededed]">{job.commute.cycling}</span>
                </div>

                <div className="p-3 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08] flex flex-col gap-1">
                  <Footprints className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                  <span className="text-xs text-[#85858b]">Walking</span>
                  <span className="text-sm font-mono font-medium tabular-nums text-[#ededed]">{job.commute.walking}</span>
                </div>
              </div>
            </div>
          )}

          {/* Role overview */}
          <div className="space-y-2.5">
            <span className="text-xs font-medium text-[#a1a1a6] block">
              Role overview
            </span>
            <p className="text-[13px] text-[#a1a1a6] leading-relaxed bg-[#19191b] p-4 rounded-xl border border-[#ededed]/[0.08]">
              {job.description || 'View full job requirements on the official hiring page.'}
            </p>

            {job.tags && job.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {job.tags.map((tag, i) => (
                  <span key={i} className="px-2 py-1 rounded-md bg-[#19191b] text-[#a1a1a6] text-xs font-mono border border-[#ededed]/[0.08]">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-[#ededed]/[0.08] bg-[#0f0f10] flex items-center justify-between gap-3">
          <button
            onClick={() => onReportScam(job)}
            className="px-3 py-2 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-[#ededed]/[0.08] text-[#a1a1a6] hover:text-[#e5484d] text-xs font-medium flex items-center gap-1.5 transition-colors duration-150 ease-unslop cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
            <span>Report</span>
          </button>

          <a
            href={job.apply_url || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 px-5 py-2.5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] flex items-center justify-center gap-2 transition-colors duration-150 ease-unslop text-center"
          >
            <span>Apply on official portal</span>
            <ExternalLink className="w-4 h-4" strokeWidth={1.5} />
          </a>
        </div>
      </div>
    </div>
  );
}
