import React, { useState, useRef, useEffect } from 'react';
import { Search, Navigation, SlidersHorizontal, MapPin, X, ChevronDown, Sparkles, Loader2, Compass } from 'lucide-react';
import { INITIAL_HUBS } from '../data/demoJobs';
import { searchAddressesAutocomplete } from '../services/geocodingService';

export default function SearchBar({
  searchQuery,
  onSearchChange,
  onLocationSelect,
  onLocateUser,
  isLocating,
  currentLocationName,
  toggleFilters,
  hasActiveFilters,
  jobCount = 0
}) {
  const [isOpenHubs, setIsOpenHubs] = useState(false);
  const [addressInput, setAddressInput] = useState('');
  const [addressSuggestions, setAddressSuggestions] = useState([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const dropdownRef = useRef(null);
  const searchTimeoutRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpenHubs(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced live address search
  const handleAddressInputChange = (val) => {
    setAddressInput(val);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (val.trim().length < 2) {
      setAddressSuggestions([]);
      setIsSearchingAddress(false);
      return;
    }

    setIsSearchingAddress(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const results = await searchAddressesAutocomplete(val);
        setAddressSuggestions(results);
      } catch (e) {
        console.error('Autocomplete error:', e);
      } finally {
        setIsSearchingAddress(false);
      }
    }, 350);
  };

  return (
    <div className="relative w-full max-w-xl mx-auto flex flex-col gap-2 z-30 pointer-events-auto">
      {/* Top Main Floating Bar */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl glass-panel shadow-glass border border-white/10">
        
        {/* Hub / City & Address Quick Picker */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsOpenHubs(!isOpenHubs)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/5 transition-colors"
            title="Set exact location or switch hub"
          >
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <span className="max-w-[125px] truncate">
              {currentLocationName ? currentLocationName.split(',')[0] : 'Bengaluru'}
            </span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {/* Location & Address Picker Dropdown */}
          {isOpenHubs && (
            <div className="absolute top-full left-0 mt-2 w-80 p-3 rounded-2xl glass-panel shadow-glass-dark border border-white/15 animate-in fade-in slide-in-from-top-2 duration-150 z-50">
              
              {/* Address Search Input */}
              <div className="relative flex items-center mb-2.5">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={addressInput}
                  onChange={(e) => handleAddressInputChange(e.target.value)}
                  placeholder="Type exact address, area, pincode..."
                  className="w-full bg-slate-800/90 text-slate-100 placeholder-slate-400 text-xs pl-8 pr-7 py-2 rounded-xl border border-white/10 focus:outline-none focus:border-emerald-500"
                  autoFocus
                />
                {isSearchingAddress ? (
                  <Loader2 className="w-3.5 h-3.5 text-emerald-400 absolute right-2.5 animate-spin" />
                ) : addressInput ? (
                  <button
                    onClick={() => handleAddressInputChange('')}
                    className="absolute right-2 p-1 text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                ) : null}
              </div>

              {/* Suggestions from Nominatim */}
              {addressSuggestions.length > 0 ? (
                <div className="space-y-1 mb-2 max-h-48 overflow-y-auto">
                  <div className="px-1 text-[10px] font-bold text-emerald-400 uppercase tracking-wider mb-1">
                    Matching Locations
                  </div>
                  {addressSuggestions.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        onLocationSelect({ lat: item.lat, lon: item.lon, name: item.name });
                        setIsOpenHubs(false);
                        setAddressInput('');
                        setAddressSuggestions([]);
                      }}
                      className="w-full flex items-start gap-2 p-2 rounded-xl text-left text-xs hover:bg-emerald-500/20 text-slate-200 transition-colors border border-transparent hover:border-emerald-500/30"
                    >
                      <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-white truncate">{item.name}</span>
                        <span className="text-[10px] text-slate-400 truncate">{item.displayName}</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Top Tech Hubs */}
              <div className="pt-2 border-t border-white/10">
                <div className="px-1 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Preset Tech Hubs</span>
                  <Sparkles className="w-3 h-3 text-emerald-400" />
                </div>
                <div className="mt-1 space-y-1 max-h-44 overflow-y-auto">
                  {INITIAL_HUBS.map((hub) => (
                    <button
                      key={hub.name}
                      onClick={() => {
                        onLocationSelect(hub);
                        setIsOpenHubs(false);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-xs font-medium hover:bg-emerald-500/20 hover:text-emerald-300 text-slate-200 transition-colors"
                    >
                      <div className="flex flex-col">
                        <span className="font-semibold">{hub.name.split(' ')[0]}</span>
                        <span className="text-[10px] text-slate-400">{hub.name}</span>
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                        {hub.country}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Keyword Search Input */}
        <div className="relative flex-1 flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search role, skills (React, Go, AI)..."
            className="w-full bg-transparent pl-9 pr-8 py-2 text-xs font-medium text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2 p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filters Toggle Button */}
        <button
          onClick={toggleFilters}
          className={`relative p-2 rounded-xl border transition-all ${
            hasActiveFilters
              ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm shadow-emerald-500/30'
              : 'bg-white/5 hover:bg-white/15 text-slate-200 border-white/5'
          }`}
          title="Toggle filters"
        >
          <SlidersHorizontal className="w-4 h-4" />
          {hasActiveFilters && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-900 animate-ping-slow" />
          )}
        </button>
      </div>
    </div>
  );
}
