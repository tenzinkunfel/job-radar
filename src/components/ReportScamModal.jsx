import React, { useState } from 'react';
import { X, ShieldAlert, CheckCircle2, Send, AlertTriangle } from 'lucide-react';
import { submitScamReport } from '../supabaseClient';

const REPORT_REASONS = [
  'Demanded upfront registration or training fee / deposit',
  'Redirected to unverified Telegram or WhatsApp group',
  'Recruiter using free email (@gmail/@yahoo) instead of company domain',
  'Unrealistic guaranteed salary for simple data typing tasks',
  'Suspected phishing link or credential theft',
  'Company impersonation / fake recruiter'
];

export default function ReportScamModal({ job, onClose }) {
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [reporterEmail, setReporterEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  if (!job) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await submitScamReport({
        jobId: job.id,
        reason: selectedReason,
        details,
        reporterEmail
      });
      setIsSubmitted(true);
    } catch (err) {
      console.error('Scam report submission error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200 pointer-events-auto">
      <div 
        className="relative w-full max-w-md bg-slate-900 border border-rose-500/30 rounded-3xl shadow-glass-dark p-6 overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2 text-rose-400">
            <ShieldAlert className="w-5 h-5" />
            <h3 className="text-base font-bold text-white">Report Job Listing</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isSubmitted ? (
          <div className="py-8 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="text-base font-bold text-white">Report Submitted</h4>
            <p className="text-xs text-slate-400 max-w-xs">
              Thank you for keeping JobRadar safe. Our automated anti-scam rule engine has flagged this listing for quarantine.
            </p>
            <button
              onClick={onClose}
              className="mt-2 px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="p-3 rounded-xl bg-slate-800/60 border border-white/5 text-xs">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Reporting listing:</span>
              <span className="font-bold text-white block truncate">{job.title}</span>
              <span className="text-slate-400 text-[11px]">{job.company}</span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Select Violation Reason
              </label>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {REPORT_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-center gap-2 p-2 rounded-xl text-xs cursor-pointer border transition-all ${
                      selectedReason === reason
                        ? 'bg-rose-950/40 border-rose-500/50 text-rose-200'
                        : 'bg-slate-800/30 border-white/5 text-slate-300 hover:bg-slate-800/70'
                    }`}
                  >
                    <input
                      type="radio"
                      name="scamReason"
                      value={reason}
                      checked={selectedReason === reason}
                      onChange={() => setSelectedReason(reason)}
                      className="text-rose-500 focus:ring-rose-500"
                    />
                    <span className="text-[11px] font-medium leading-tight">{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Additional Evidence (Optional)
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Paste screenshots link, Telegram username, or recruiter messages..."
                rows={2}
                className="w-full bg-slate-800 text-slate-100 placeholder-slate-500 text-xs p-2.5 rounded-xl border border-white/10 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-rose-600/30"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Submitting...' : 'Submit Report'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
