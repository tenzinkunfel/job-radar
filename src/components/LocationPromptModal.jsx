import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Search, X, Loader2, Globe } from 'lucide-react';
import { INITIAL_HUBS } from '../data/demoJobs';
import { searchLandmarksAutocomplete } from '../services/geocodingService';
import { animateModalEnter } from '../utils/motion';

export default function LocationPromptModal({
  isOpen,
  onClose,
  onSelectLocation,
  currentLocationName,
  nearbyLandmarks = [],
  isLoadingLandmarks = false
}) {
  const [landmarkInput, setLandmarkInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchTimeout, setSearchTimeout] = useState(null);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleInputChange = (val) => {
    setLandmarkInput(val);
    if (searchTimeout) clearTimeout(searchTimeout);

    if (val.trim().length < 2) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const results = await searchLandmarksAutocomplete(val);
        setSuggestions(results);
      } catch (err) {
        console.error('Landmark search error:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);
    setSearchTimeout(timer);
  };

  const handleSelectLandmark = (item) => {
    onSelectLocation({
      lat: item.lat,
      lon: item.lon,
      name: item.name
    });
    setLandmarkInput('');
    setSuggestions([]);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f0f10]/80 pointer-events-auto"
      onClick={onClose}
    >
      <div
        ref={cardRef}
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#141415] border border-[#ededed]/[0.08] shadow-2xl p-6 text-[#ededed]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close landmark modal"
          className="absolute top-4 right-4 p-2 rounded-lg text-[#85858b] hover:text-[#ededed] hover:bg-[#19191b] transition-colors duration-150 ease-unslop cursor-pointer"
          title="Close"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>

        {/* Header */}
        <div className="mb-4 pr-8">
          <h3 className="text-lg font-medium text-[#ededed]">Select landmark</h3>
          <p className="text-[13px] text-[#a1a1a6] mt-1">
            Search any state, city, tech park, or transit station, or pick a surrounding landmark.
          </p>
        </div>

        {/* Active landmark */}
        <div className="mb-4 p-3 rounded-xl bg-[#19191b] border border-[#ededed]/[0.08] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="w-4 h-4 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
            <div className="flex flex-col min-w-0">
              <span className="text-xs text-[#85858b]">Active landmark</span>
              <span className="text-[13px] font-medium text-[#ededed] truncate">
                {currentLocationName || 'Koramangala 4th Block, Bengaluru'}
              </span>
            </div>
          </div>
        </div>

        {/* Landmark search input */}
        <div className="relative mb-5">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-[#85858b] absolute left-3 pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              value={landmarkInput}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="Search landmarks"
              className="w-full bg-[#19191b] text-[#ededed] placeholder-[#85858b] text-[13px] pl-9 pr-9 py-2.5 rounded-lg border border-[#ededed]/[0.08] focus:outline-none focus:border-[#4cc38a]/60"
              autoFocus
            />
            {isSearching ? (
              <Loader2 className="w-4 h-4 text-[#85858b] absolute right-3 animate-spin" strokeWidth={1.5} />
            ) : landmarkInput ? (
              <button
                onClick={() => handleInputChange('')}
                className="absolute right-3 p-1 text-[#85858b] hover:text-[#ededed] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            ) : null}
          </div>

          {suggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1.5 max-h-56 overflow-y-auto rounded-xl bg-[#19191b] border border-[#ededed]/[0.08] shadow-2xl p-1.5 z-50 space-y-1">
              {suggestions.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelectLandmark(item)}
                  className="w-full flex items-start justify-between gap-2 p-2.5 rounded-lg text-left text-[13px] hover:bg-[#232325] text-[#ededed] transition-colors duration-150 ease-unslop cursor-pointer"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <MapPin className="w-4 h-4 text-[#85858b] shrink-0 mt-0.5" strokeWidth={1.5} />
                    <div className="flex flex-col min-w-0">
                      <span className="font-medium text-[#ededed] truncate">{item.name}</span>
                      <span className="text-xs text-[#85858b] truncate">{item.displayName}</span>
                    </div>
                  </div>
                  {item.type && (
                    <span className="text-xs font-mono text-[#85858b] shrink-0">
                      {item.type}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Surrounding landmarks */}
        <div className="mb-5">
          <div className="text-xs font-medium text-[#a1a1a6] mb-2 flex items-center justify-between">
            <span>Surrounding landmarks</span>
            {isLoadingLandmarks && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#85858b]" strokeWidth={1.5} />}
          </div>

          {nearbyLandmarks.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
              {nearbyLandmarks.slice(0, 8).map((hub) => (
                <button
                  key={`${hub.name}-${hub.lat}`}
                  onClick={() => handleSelectLandmark(hub)}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#19191b] hover:bg-[#232325] text-[#ededed] border border-[#ededed]/[0.08] text-xs font-medium transition-colors duration-150 ease-unslop text-left cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate">{hub.shortName || hub.name}</div>
                    <div className="text-[11px] font-mono tabular-nums text-[#85858b] truncate mt-0.5">
                      {hub.category} · {hub.distanceLabel}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-[#19191b] border border-[#ededed]/[0.08] text-xs text-[#85858b]">
              {isLoadingLandmarks ? 'Finding surrounding landmarks' : 'Search above to pick any landmark'}
            </div>
          )}
        </div>

        {/* Other states and cities */}
        <div>
          <div className="text-xs font-medium text-[#a1a1a6] mb-2 flex items-center justify-between">
            <span>Other states and cities</span>
            <Globe className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
            {INITIAL_HUBS.map((hub) => (
              <button
                key={hub.name}
                onClick={() => handleSelectLandmark(hub)}
                className="flex items-center justify-between p-2 rounded-lg bg-[#19191b] hover:bg-[#232325] text-[#ededed] border border-[#ededed]/[0.06] text-xs font-medium transition-colors duration-150 ease-unslop text-left cursor-pointer"
              >
                <span className="truncate pr-2">{hub.name}</span>
                <span className="text-[11px] text-[#85858b] shrink-0">
                  {hub.country}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#ededed]/[0.08] text-center">
          <p className="text-xs text-[#85858b]">
            Drag the landmark pin on the map to adjust the center and update nearby landmarks.
          </p>
        </div>
      </div>
    </div>
  );
}
