import React, { useEffect, useRef, useState } from 'react';
import { X, ShieldAlert, CheckCircle2, Send } from 'lucide-react';
import { submitScamReport } from '../supabaseClient';
import { animateModalEnter } from '../utils/motion';

const REPORT_REASONS = [
  'Demanded upfront registration or training fee',
  'Redirected to unverified Telegram or WhatsApp group',
  'Recruiter using free email instead of company domain',
  'Unrealistic guaranteed salary for simple typing tasks',
  'Suspected phishing link or credential theft',
  'Company impersonation'
];

export default function ReportScamModal({ job, onClose }) {
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await submitScamReport({
        jobId: job.id,
        reason: selectedReason,
        details,
        reporterEmail: ''
      });
      setIsSubmitted(true);
    } catch (err) {
      console.error('Scam report submission error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 bg-[#0f0f10]/80 z-50 flex items-center justify-center p-4 pointer-events-auto"
      onClick={onClose}
    >
      <div
        ref={cardRef}
        className="relative w-full max-w-md bg-[#141415] border border-[#ededed]/[0.08] rounded-2xl shadow-2xl p-6 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#ededed]/[0.08]">
          <div className="flex items-center gap-2 text-[#ededed]">
            <ShieldAlert className="w-4 h-4 text-[#e5484d]" strokeWidth={1.5} />
            <h3 className="text-base font-medium">Report job listing</h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close report modal"
            className="p-1.5 rounded-lg text-[#85858b] hover:text-[#ededed] hover:bg-[#19191b] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {isSubmitted ? (
          <div className="py-8 text-center flex flex-col items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#4cc38a]" strokeWidth={1.5} />
            <h4 className="text-base font-medium text-[#ededed]">Report submitted</h4>
            <p className="text-[13px] text-[#a1a1a6] max-w-xs">
              This listing has been recorded for review by the anti-scam rules engine.
            </p>
            <button
              onClick={onClose}
              className="mt-2 px-5 py-2 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] font-medium text-[13px] cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="p-3 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08] text-xs">
              <span className="text-[#85858b] block mb-0.5">Listing</span>
              <span className="font-medium text-[#ededed] block truncate text-[13px]">{job.title}</span>
              <span className="text-[#a1a1a6]">{job.company}</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1a6] mb-2">
                Violation reason
              </label>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {REPORT_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-center gap-2.5 p-2.5 rounded-lg text-xs cursor-pointer border transition-colors duration-150 ease-unslop ${
                      selectedReason === reason
                        ? 'bg-[#232325] border-[#e5484d]/50 text-[#ededed]'
                        : 'bg-[#19191b] border-[#ededed]/[0.06] text-[#a1a1a6] hover:bg-[#232325]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="scamReason"
                      value={reason}
                      checked={selectedReason === reason}
                      onChange={() => setSelectedReason(reason)}
                      className="accent-[#e5484d]"
                    />
                    <span className="leading-snug">{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#a1a1a6] mb-1.5">
                Additional details
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Notes or recruiter handle"
                rows={2}
                className="w-full bg-[#19191b] text-[#ededed] placeholder-[#85858b] text-[13px] p-3 rounded-lg border border-[#ededed]/[0.08] focus:outline-none focus:border-[#e5484d]/60"
              />
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-[#ededed]/[0.08]">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2 rounded-lg bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] border border-[#ededed]/[0.08] text-[13px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2 rounded-lg bg-[#e5484d] hover:bg-[#d13b40] text-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" strokeWidth={1.5} />
                <span>{isSubmitting ? 'Submitting' : 'Submit report'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
