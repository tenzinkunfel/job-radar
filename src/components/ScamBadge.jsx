import React from 'react';
import { ShieldCheck, ShieldAlert, ShieldX, Info } from 'lucide-react';

export default function ScamBadge({ score = 0, isVerified = true, verifiedBadge = '', compact = false }) {
  const isSafe = score < 20;
  const isModerate = score >= 20 && score < 50;
  const isHighRisk = score >= 50;

  if (compact) {
    if (isHighRisk) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
          <ShieldX className="w-3.5 h-3.5 text-rose-400" />
          <span>High Risk ({score}%)</span>
        </span>
      );
    }
    if (isModerate) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
          <span>Caution ({score}%)</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
        <span>Verified Safe</span>
      </span>
    );
  }

  return (
    <div className={`flex items-center justify-between p-2.5 rounded-xl border ${
      isHighRisk 
        ? 'bg-rose-950/40 border-rose-500/30 text-rose-200' 
        : isModerate 
        ? 'bg-amber-950/40 border-amber-500/30 text-amber-200' 
        : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-200'
    }`}>
      <div className="flex items-center gap-2.5">
        <div className={`p-1.5 rounded-lg ${
          isHighRisk ? 'bg-rose-500/20 text-rose-400' : isModerate ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'
        }`}>
          {isHighRisk ? (
            <ShieldX className="w-4 h-4" />
          ) : isModerate ? (
            <ShieldAlert className="w-4 h-4" />
          ) : (
            <ShieldCheck className="w-4 h-4" />
          )}
        </div>
        <div>
          <div className="flex items-center gap-1.5 font-semibold text-xs tracking-wide uppercase">
            <span>
              {isHighRisk ? 'High Scam Risk' : isModerate ? 'Moderate Risk Caution' : 'Anti-Scam Verified'}
            </span>
            {verifiedBadge && (
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/10 text-slate-300 font-normal">
                {verifiedBadge}
              </span>
            )}
          </div>
          <p className="text-[11px] opacity-80">
            {isHighRisk 
              ? 'Warning: Suspicious fee or unverified contact detected.' 
              : isModerate 
              ? 'Scam rule engine flagged non-standard recruitment channels.' 
              : 'Zero upfront fees, verified ATS link and clean company record.'}
          </p>
        </div>
      </div>

      <div className="text-right pl-2 border-l border-white/10">
        <span className="text-[10px] uppercase font-bold text-slate-400 block">Risk Score</span>
        <span className={`text-sm font-extrabold ${
          isHighRisk ? 'text-rose-400' : isModerate ? 'text-amber-400' : 'text-emerald-400'
        }`}>
          {score}/100
        </span>
      </div>
    </div>
  );
}
