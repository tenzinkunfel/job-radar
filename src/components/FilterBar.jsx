import React from 'react';
import { ShieldCheck, ArrowUpDown, Briefcase, GraduationCap, Laptop } from 'lucide-react';

export default function FilterBar({
  filters,
  onFilterChange,
  onResetFilters
}) {
  const experiences = [
    { id: 'all', label: 'All Levels' },
    { id: 'entry-level', label: 'Entry-level / Freshers' },
    { id: 'internship', label: 'Internships' },
    { id: 'graduate', label: 'Graduates' }
  ];

  const jobTypes = [
    { id: 'all', label: 'All Modes' },
    { id: 'hybrid', label: 'Hybrid' },
    { id: 'remote', label: 'Remote' },
    { id: 'on-site', label: 'On-site' },
    { id: 'full-time', label: 'Full-time' }
  ];

  const sortOptions = [
    { id: 'distance', label: 'Nearest Distance (Uber Style)' },
    { id: 'salary', label: 'Highest Salary' },
    { id: 'risk', label: 'Lowest Scam Risk' }
  ];

  return (
    <div className="w-full max-w-xl mx-auto p-3 rounded-2xl glass-panel shadow-glass border border-white/10 text-xs flex flex-col gap-3 animate-in fade-in slide-in-from-top-3 duration-200 pointer-events-auto">
      {/* Scam Shield Fast Toggle */}
      <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30">
        <div className="flex items-center gap-2 text-emerald-300 font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Anti-Scam Shield Active</span>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(e) => onFilterChange('verifiedOnly', e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
          <span className="ml-2 text-[11px] font-medium text-slate-300">
            {filters.verifiedOnly ? 'Verified Only' : 'Show All (Including Flagged)'}
          </span>
        </label>
      </div>

      {/* Experience Chips */}
      <div>
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
          Experience Level
        </span>
        <div className="flex flex-wrap gap-1.5">
          {experiences.map((exp) => (
            <button
              key={exp.id}
              onClick={() => onFilterChange('experience', exp.id)}
              className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-all ${
                filters.experience === exp.id
                  ? 'bg-emerald-500 text-slate-950 font-semibold shadow-sm shadow-emerald-500/20'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5'
              }`}
            >
              {exp.label}
            </button>
          ))}
        </div>
      </div>

      {/* Work Mode Chips */}
      <div>
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
          Work Mode
        </span>
        <div className="flex flex-wrap gap-1.5">
          {jobTypes.map((type) => (
            <button
              key={type.id}
              onClick={() => onFilterChange('jobType', type.id)}
              className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-all ${
                filters.jobType === type.id
                  ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm shadow-sky-500/20'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5'
              }`}
            >
              {type.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sorting */}
      <div className="flex items-center justify-between pt-2 border-t border-white/10">
        <div className="flex items-center gap-1.5 text-slate-300 text-xs">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-[11px] font-semibold">Sort By:</span>
          <select
            value={filters.sortBy}
            onChange={(e) => onFilterChange('sortBy', e.target.value)}
            className="bg-slate-800 text-slate-200 rounded-lg px-2 py-1 text-xs border border-white/10 focus:outline-none focus:border-emerald-500"
          >
            {sortOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onResetFilters}
          className="text-[11px] text-slate-400 hover:text-rose-400 underline underline-offset-2 transition-colors"
        >
          Reset Filters
        </button>
      </div>
    </div>
  );
}
