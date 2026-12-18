import React from 'react';

export default function RadarScanEffect({ isScanning }) {
  if (!isScanning) return null;

  return (
    <div className="pointer-events-none fixed top-0 inset-x-0 z-40 h-0.5 bg-[#19191b]">
      <div className="h-full w-1/3 bg-[#4cc38a] opacity-80 animate-pulse" />
    </div>
  );
}
