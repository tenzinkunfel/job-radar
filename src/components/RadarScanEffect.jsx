import React from 'react';

export default function RadarScanEffect({ isScanning }) {
  if (!isScanning) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden flex items-center justify-center">
      <div className="relative w-96 h-96 rounded-full border border-emerald-500/20 animate-ping-slow">
        {/* Radar beam rotation */}
        <div 
          className="absolute inset-0 rounded-full border-t-2 border-emerald-400 opacity-60 animate-spin" 
          style={{ animationDuration: '3s' }}
        />
      </div>
    </div>
  );
}
