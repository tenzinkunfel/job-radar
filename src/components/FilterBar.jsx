import React from 'react';
import { ShieldCheck, ArrowUpDown, Globe } from 'lucide-react';

export default function FilterBar({
  filters,
  onFilterChange,
  onResetFilters
}) {
  const experiences = [
    { id: 'all', label: 'All levels' },
    { id: 'entry-level', label: 'Entry level' },
    { id: 'internship', label: 'Internship' },
    { id: 'mid-level', label: 'Mid level' },
    { id: 'senior', label: 'Senior' }
  ];

  const jobTypes = [
    { id: 'all', label: 'All modes' },
    { id: 'hybrid', label: 'Hybrid' },
    { id: 'remote', label: 'Remote' },
    { id: 'on-site', label: 'On-site' },
    { id: 'full-time', label: 'Full-time' }
  ];

  const sources = [
    { id: 'all', label: 'All sources' },
    { id: 'arbeitnow', label: 'Arbeitnow' },
    { id: 'hacker news', label: 'Hacker News' },
    { id: 'oss', label: 'RemoteOK / OSS' },
    { id: 'ats', label: 'Company ATS' }
  ];

  const sortOptions = [
    { id: 'distance', label: 'Nearest to landmark' },
    { id: 'salary', label: 'Highest salary' },
    { id: 'risk', label: 'Lowest scam risk' }
  ];

  return (
    <div className="w-full max-w-xl mx-auto p-4 rounded-2xl panel-surface-deep text-[13px] flex flex-col gap-4 pointer-events-auto">
      {/* Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#19191b] border border-[#ededed]/[0.08] cursor-pointer">
          <span className="flex items-center gap-2 text-[#ededed] text-[13px] font-medium">
            <ShieldCheck className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
            <span>Verified only</span>
          </span>
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(e) => onFilterChange('verifiedOnly', e.target.checked)}
            className="accent-[#4cc38a] w-4 h-4 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#19191b] border border-[#ededed]/[0.08] cursor-pointer">
          <span className="flex items-center gap-2 text-[#ededed] text-[13px] font-medium">
            <Globe className="w-4 h-4 text-[#a1a1a6]" strokeWidth={1.5} />
            <span>Include remote</span>
          </span>
          <input
            type="checkbox"
            checked={filters.includeRemote}
            onChange={(e) => onFilterChange('includeRemote', e.target.checked)}
            className="accent-[#4cc38a] w-4 h-4 cursor-pointer"
          />
        </label>
      </div>

      {/* Experience level */}
      <div>
        <span className="text-xs font-medium text-[#a1a1a6] block mb-2">
          Experience level
        </span>
        <div className="flex flex-wrap gap-1.5">
          {experiences.map((exp) => (
            <button
              key={exp.id}
              onClick={() => onFilterChange('experience', exp.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer border ${
                filters.experience === exp.id
                  ? 'bg-[#ededed] text-[#141415] border-[#ededed]'
                  : 'bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] border-[#ededed]/[0.08]'
              }`}
            >
              {exp.label}
            </button>
          ))}
        </div>
      </div>

      {/* Work mode */}
      <div>
        <span className="text-xs font-medium text-[#a1a1a6] block mb-2">
          Work mode
        </span>
        <div className="flex flex-wrap gap-1.5">
          {jobTypes.map((type) => (
            <button
              key={type.id}
              onClick={() => onFilterChange('jobType', type.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer border ${
                filters.jobType === type.id
                  ? 'bg-[#ededed] text-[#141415] border-[#ededed]'
                  : 'bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] border-[#ededed]/[0.08]'
              }`}
            >
              {type.label}
            </button>
          ))}
        </div>
      </div>

      {/* Source filter */}
      <div>
        <span className="text-xs font-medium text-[#a1a1a6] block mb-2">
          Job source
        </span>
        <div className="flex flex-wrap gap-1.5">
          {sources.map((src) => (
            <button
              key={src.id}
              onClick={() => onFilterChange('source', src.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer border ${
                (filters.source || 'all') === src.id
                  ? 'bg-[#ededed] text-[#141415] border-[#ededed]'
                  : 'bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] border-[#ededed]/[0.08]'
              }`}
            >
              {src.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sorting */}
      <div className="flex items-center justify-between pt-3 border-t border-[#ededed]/[0.08]">
        <div className="flex items-center gap-2 text-[#a1a1a6] text-xs">
          <ArrowUpDown className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
          <span>Sort by</span>
          <select
            value={filters.sortBy}
            onChange={(e) => onFilterChange('sortBy', e.target.value)}
            className="bg-[#19191b] text-[#ededed] rounded-lg px-2.5 py-1.5 text-xs border border-[#ededed]/[0.08] focus:outline-none focus:border-[#4cc38a]/60"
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
          className="text-xs text-[#85858b] hover:text-[#ededed] transition-colors duration-150 ease-unslop cursor-pointer"
        >
          Reset filters
        </button>
      </div>
    </div>
  );
}
