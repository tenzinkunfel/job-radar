import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured } from '../supabaseClient';
import { tweenCount } from '../utils/motion';

export default function StatsPill({ latencyMs = 4, verifiedCount = 0, totalPool = 0, activeFeeds = 0 }) {
  const isCloudSupabase = isSupabaseConfigured();
  const [displayVerified, setDisplayVerified] = useState(verifiedCount);
  const [displayPool, setDisplayPool] = useState(totalPool);
  const prevVerifiedRef = useRef(verifiedCount);
  const prevPoolRef = useRef(totalPool);

  useEffect(() => {
    const from = prevVerifiedRef.current;
    prevVerifiedRef.current = verifiedCount;
    return tweenCount(from, verifiedCount, setDisplayVerified);
  }, [verifiedCount]);

  useEffect(() => {
    const from = prevPoolRef.current;
    prevPoolRef.current = totalPool;
    return tweenCount(from, totalPool, setDisplayPool);
  }, [totalPool]);

  return (
    <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg panel-surface text-xs font-mono tabular-nums text-[#a1a1a6] pointer-events-auto">
      <span>{latencyMs}ms</span>
      <span className="text-[#ededed]/15">·</span>
      <span className="hidden md:inline">
        {isCloudSupabase
          ? 'PostGIS'
          : activeFeeds > 0
          ? `${activeFeeds} feeds · ${displayPool}`
          : 'Snapshot'}
      </span>
      <span className="hidden md:inline text-[#ededed]/15">·</span>
      <span className="inline-flex items-center gap-1.5 text-[#ededed]">
        <ShieldCheck className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
        <span>{displayVerified} verified</span>
      </span>
    </div>
  );
}
