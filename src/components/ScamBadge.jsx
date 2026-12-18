import React from 'react';
import { ShieldCheck, ShieldAlert, ShieldX } from 'lucide-react';

export default function ScamBadge({ score = 0, verifiedBadge = '', compact = false }) {
  const isModerate = score >= 20 && score < 50;
  const isHighRisk = score >= 50;

  if (compact) {
    if (isHighRisk) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e5484d] tabular-nums">
          <ShieldX className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>High risk ({score}%)</span>
        </span>
      );
    }
    if (isModerate) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e5a00d] tabular-nums">
          <ShieldAlert className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>Caution ({score}%)</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4cc38a]">
        <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.5} />
        <span>Verified</span>
      </span>
    );
  }

  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08]">
      <div className="flex items-center gap-3">
        <div className={isHighRisk ? 'text-[#e5484d]' : isModerate ? 'text-[#e5a00d]' : 'text-[#4cc38a]'}>
          {isHighRisk ? (
            <ShieldX className="w-4 h-4" strokeWidth={1.5} />
          ) : isModerate ? (
            <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
          ) : (
            <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
          )}
        </div>
        <div>
          <div className="flex items-center gap-2 text-[13px] font-medium text-[#ededed]">
            <span>
              {isHighRisk ? 'High scam risk' : isModerate ? 'Moderate risk' : 'Verified source'}
            </span>
            {verifiedBadge && (
              <span className="text-xs font-mono text-[#85858b]">
                {verifiedBadge}
              </span>
            )}
          </div>
          <p className="text-xs text-[#a1a1a6] mt-0.5">
            {isHighRisk
              ? 'Suspicious fee or unverified contact detected'
              : isModerate
              ? 'Non-standard recruitment channel detected'
              : 'Zero upfront fees and verified hiring portal'}
          </p>
        </div>
      </div>

      <div className="text-right pl-3 border-l border-[#ededed]/[0.08] shrink-0">
        <span className="text-xs text-[#85858b] block">Risk</span>
        <span className={`text-sm font-mono font-medium tabular-nums ${
          isHighRisk ? 'text-[#e5484d]' : isModerate ? 'text-[#e5a00d]' : 'text-[#4cc38a]'
        }`}>
          {score}/100
        </span>
      </div>
    </div>
  );
}
