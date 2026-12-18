import React, { useState, useRef, useEffect } from 'react';
import { Search, SlidersHorizontal, MapPin, X, ChevronDown, Loader2 } from 'lucide-react';
import { INITIAL_HUBS } from '../data/demoJobs';
import { searchLandmarksAutocomplete } from '../services/geocodingService';

export default function SearchBar({
  searchQuery,
  onSearchChange,
  onLocationSelect,
  currentLocationName,
  nearbyLandmarks = [],
  isLoadingLandmarks = false,
  toggleFilters,
  hasActiveFilters
}) {
  const [isOpenLandmarks, setIsOpenLandmarks] = useState(false);
  const [landmarkInput, setLandmarkInput] = useState('');
  const [landmarkSuggestions, setLandmarkSuggestions] = useState([]);
  const [isSearchingLandmark, setIsSearchingLandmark] = useState(false);
  const dropdownRef = useRef(null);
  const searchTimeoutRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpenLandmarks(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpenLandmarks(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLandmarkInputChange = (val) => {
    setLandmarkInput(val);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (val.trim().length < 2) {
      setLandmarkSuggestions([]);
      setIsSearchingLandmark(false);
      return;
    }

    setIsSearchingLandmark(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const results = await searchLandmarksAutocomplete(val);
        setLandmarkSuggestions(results);
      } catch (e) {
        console.error('Landmark autocomplete error:', e);
      } finally {
        setIsSearchingLandmark(false);
      }
    }, 300);
  };

  const handleLandmarkClick = (landmark) => {
    onLocationSelect(landmark);
    setIsOpenLandmarks(false);
    setLandmarkInput('');
    setLandmarkSuggestions([]);
  };

  return (
    <div className="relative w-full max-w-xl mx-auto flex flex-col gap-2 z-30 pointer-events-auto">
      {/* Main search bar */}
      <div className="flex items-center gap-2 p-1.5 rounded-xl panel-surface">
        {/* Landmark selector dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsOpenLandmarks(!isOpenLandmarks)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#19191b] hover:bg-[#232325] text-[#ededed] text-[13px] font-medium border border-[#ededed]/[0.08] transition-colors duration-150 ease-unslop cursor-pointer"
            title="Switch landmark"
          >
            <MapPin className="w-4 h-4 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
            <span className="max-w-[132px] truncate">
              {currentLocationName ? currentLocationName.split(',')[0] : 'Select landmark'}
            </span>
            <ChevronDown className="w-4 h-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
          </button>

          {isOpenLandmarks && (
            <div className="absolute top-full left-0 mt-2 w-80 sm:w-96 p-4 rounded-2xl panel-surface-deep z-50">
              <div className="relative flex items-center mb-3">
                <Search className="w-4 h-4 text-[#85858b] absolute left-3 pointer-events-none" strokeWidth={1.5} />
                <input
                  type="text"
                  value={landmarkInput}
                  onChange={(e) => handleLandmarkInputChange(e.target.value)}
                  placeholder="Search landmarks or cities"
                  className="w-full bg-[#19191b] text-[#ededed] placeholder-[#85858b] text-[13px] pl-9 pr-8 py-2 rounded-lg border border-[#ededed]/[0.08] focus:outline-none focus:border-[#4cc38a]/60"
                  autoFocus
                />
                {isSearchingLandmark ? (
                  <Loader2 className="w-4 h-4 text-[#85858b] absolute right-3 animate-spin" strokeWidth={1.5} />
                ) : landmarkInput ? (
                  <button
                    onClick={() => handleLandmarkInputChange('')}
                    className="absolute right-2.5 p-1 text-[#85858b] hover:text-[#ededed] cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                ) : null}
              </div>

              {landmarkSuggestions.length > 0 && (
                <div className="space-y-1 mb-3 max-h-48 overflow-y-auto">
                  <div className="px-1 text-xs font-medium text-[#a1a1a6] mb-1">
                    Matching landmarks
                  </div>
                  {landmarkSuggestions.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleLandmarkClick({ lat: item.lat, lon: item.lon, name: item.name })}
                      className="w-full flex items-start gap-2.5 p-2 rounded-lg text-left text-[13px] hover:bg-[#232325] text-[#ededed] transition-colors duration-150 ease-unslop cursor-pointer"
                    >
                      <MapPin className="w-4 h-4 text-[#85858b] shrink-0 mt-0.5" strokeWidth={1.5} />
                      <div className="flex flex-col min-w-0">
                        <span className="font-medium text-[#ededed] truncate">{item.name}</span>
                        <span className="text-xs text-[#85858b] truncate">{item.displayName}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Surrounding landmarks */}
              <div className="pt-3 border-t border-[#ededed]/[0.08]">
                <div className="px-1 pb-2 text-xs font-medium text-[#a1a1a6] flex items-center justify-between">
                  <span>Surrounding landmarks</span>
                  {isLoadingLandmarks && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#85858b]" strokeWidth={1.5} />}
                </div>

                {nearbyLandmarks.length > 0 ? (
                  <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                    {nearbyLandmarks.slice(0, 8).map((hub) => (
                      <button
                        key={`${hub.name}-${hub.lat}`}
                        onClick={() => handleLandmarkClick(hub)}
                        className="flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors duration-150 ease-unslop border bg-[#19191b] hover:bg-[#232325] text-[#ededed] border-[#ededed]/[0.06] cursor-pointer"
                        title={`${hub.name} (${hub.distanceLabel})`}
                      >
                        <span className="truncate">{hub.shortName || hub.name}</span>
                        <span className="text-[11px] font-mono tabular-nums text-[#85858b] shrink-0 ml-1.5">
                          {hub.distanceLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="px-1 py-2 text-xs text-[#85858b]">
                    {isLoadingLandmarks ? 'Finding surrounding landmarks' : 'Search above to pick any landmark'}
                  </div>
                )}
              </div>

              {/* Other cities & hubs */}
              <div className="pt-3 mt-3 border-t border-[#ededed]/[0.08]">
                <div className="px-1 pb-2 text-xs font-medium text-[#a1a1a6]">
                  Other states and cities
                </div>
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {INITIAL_HUBS.map((hub) => (
                    <button
                      key={hub.name}
                      onClick={() => handleLandmarkClick(hub)}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-xs font-medium hover:bg-[#232325] text-[#ededed] transition-colors duration-150 ease-unslop cursor-pointer"
                    >
                      <span className="truncate pr-2">{hub.name}</span>
                      <span className="text-[11px] text-[#85858b] shrink-0">
                        {hub.country}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Keyword search input */}
        <div className="relative flex-1 flex items-center">
          <Search className="w-4 h-4 text-[#85858b] absolute left-2.5 pointer-events-none" strokeWidth={1.5} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search roles or companies"
            className="w-full bg-transparent pl-9 pr-8 py-2 text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              aria-label="Clear search query"
              className="absolute right-2 p-1 rounded-md text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          )}
        </div>

        {/* Filters toggle */}
        <button
          onClick={toggleFilters}
          aria-label="Filters"
          aria-expanded={hasActiveFilters}
          className={`relative p-2 rounded-lg border transition-colors duration-150 ease-unslop cursor-pointer ${
            hasActiveFilters
              ? 'bg-[#232325] text-[#4cc38a] border-[#4cc38a]/50'
              : 'bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] border-[#ededed]/[0.08]'
          }`}
          title="Filters"
        >
          <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Dynamic nearby landmarks bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 px-1">
        <span className="text-xs text-[#85858b] shrink-0 mr-1">
          Nearby
        </span>
        {nearbyLandmarks.length > 0 ? (
          nearbyLandmarks.slice(0, 7).map((hub) => (
            <button
              key={`${hub.name}-${hub.lat}`}
              onClick={() => onLocationSelect(hub)}
              title={`${hub.name} (${hub.distanceLabel})`}
              className="shrink-0 px-2.5 py-1 rounded-md text-xs font-medium transition-colors duration-150 ease-unslop border cursor-pointer bg-[#141415]/95 hover:bg-[#232325] text-[#ededed] border-[#ededed]/[0.08] flex items-center gap-1.5"
            >
              <span>{hub.shortName || hub.name}</span>
              <span className="text-[11px] font-mono tabular-nums text-[#85858b]">{hub.distanceLabel}</span>
            </button>
          ))
        ) : (
          <span className="text-xs text-[#85858b]">
            {isLoadingLandmarks ? 'Loading nearby landmarks' : 'Pick a landmark above'}
          </span>
        )}
      </div>
    </div>
  );
}
