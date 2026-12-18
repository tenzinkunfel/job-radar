import React from 'react';
import { Compass } from 'lucide-react';

const RADIUS_OPTIONS = [
  { label: '2 km', meters: 2000 },
  { label: '5 km', meters: 5000 },
  { label: '10 km', meters: 10000 },
  { label: '25 km', meters: 25000 },
  { label: '50 km', meters: 50000 },
];

export default function RadiusSelector({ selectedRadius, onSelectRadius }) {
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-xl panel-surface text-xs font-medium">
      <div className="flex items-center gap-1.5 px-2 py-1 text-[#85858b]">
        <Compass className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
        <span className="hidden sm:inline text-xs font-normal text-[#a1a1a6]">Radius</span>
      </div>
      <div className="flex items-center gap-1">
        {RADIUS_OPTIONS.map((opt) => {
          const isActive = selectedRadius === opt.meters;
          return (
            <button
              key={opt.meters}
              onClick={() => onSelectRadius(opt.meters)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums transition-colors duration-150 ease-unslop cursor-pointer ${
                isActive
                  ? 'bg-[#232325] text-[#ededed] border border-[#ededed]/15'
                  : 'text-[#85858b] hover:text-[#ededed] hover:bg-[#19191b] border border-transparent'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
