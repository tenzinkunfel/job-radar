import React, { useState } from 'react';
import { MapPin, Navigation, Crosshair, Search, X, CheckCircle2, Sparkles, Loader2, Compass } from 'lucide-react';
import { POPULAR_LOCALITIES } from '../data/demoJobs';
import { searchAddressesAutocomplete } from '../services/geocodingService';

export default function LocationPromptModal({
  isOpen,
  onClose,
  onLocateGPS,
  isLocating,
  onSelectLocation,
  currentLocationName,
  source,
  accuracy
}) {
  const [addressInput, setAddressInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchTimeout, setSearchTimeout] = useState(null);

  if (!isOpen) return null;

  const handleInputChange = (val) => {
    setAddressInput(val);
    if (searchTimeout) clearTimeout(searchTimeout);

    if (val.trim().length < 2) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const results = await searchAddressesAutocomplete(val);
        setSuggestions(results);
      } catch (err) {
        console.error('Autocomplete search error:', err);
      } finally {
        setIsSearching(false);
      }
    }, 350);
    setSearchTimeout(timer);
  };

  const handleSelectSuggestion = (item) => {
    onSelectLocation({
      lat: item.lat,
      lon: item.lon,
      name: item.name
    });
    onClose();
  };

  const handleSelectHub = (hub) => {
    onSelectLocation(hub);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200 pointer-events-auto">
      <div className="relative w-full max-w-lg rounded-3xl bg-slate-900 border border-emerald-500/30 shadow-2xl overflow-hidden p-6 text-slate-100 animate-in zoom-in-95 duration-200">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0">
            <Crosshair className="w-6 h-6 text-white animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-white tracking-tight">Set Accurate Location</h3>
            <p className="text-xs text-slate-400">
              Calculate exact commute times (driving, transit, walking) to all nearby jobs.
            </p>
          </div>
        </div>

        {/* Current Detected Location Status */}
        <div className="mb-4 p-3 rounded-2xl bg-slate-800/60 border border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-white truncate">
                {currentLocationName || 'Detecting Area...'}
              </span>
              <span className="text-[10px] text-slate-400">
                {source === 'gps' ? `GPS Accuracy: ±${accuracy || 50}m` : 'Approximated by network'}
              </span>
            </div>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
            source === 'gps' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
          }`}>
            {source === 'gps' ? 'GPS Active' : 'Approximate'}
          </span>
        </div>

        {/* Option 1: Browser GPS High Accuracy Button */}
        <button
          onClick={() => {
            onLocateGPS();
            onClose();
          }}
          disabled={isLocating}
          className="w-full mb-4 py-3 px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 transition-all active:scale-[0.98]"
        >
          {isLocating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              <span>Acquiring High Accuracy GPS...</span>
            </>
          ) : (
            <>
              <Navigation className="w-4 h-4 text-white" />
              <span>Use My Exact GPS Location (1-Click)</span>
            </>
          )}
        </button>

        {/* Option 2: Search Exact Area / Pincode */}
        <div className="relative mb-4">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="Or type exact area, colony, metro station, pincode..."
              className="w-full bg-slate-800 text-slate-100 placeholder-slate-400 text-xs pl-9 pr-8 py-2.5 rounded-xl border border-white/10 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {isSearching ? (
              <Loader2 className="w-4 h-4 text-emerald-400 absolute right-3 animate-spin" />
            ) : addressInput ? (
              <button
                onClick={() => handleInputChange('')}
                className="absolute right-3 p-1 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          {/* Autocomplete Suggestions */}
          {suggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-2xl bg-slate-800/95 backdrop-blur-md border border-white/15 shadow-2xl p-1.5 z-50 space-y-1">
              {suggestions.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelectSuggestion(item)}
                  className="w-full flex items-start gap-2 p-2 rounded-xl text-left text-xs hover:bg-emerald-500/20 text-slate-200 transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold text-white truncate">{item.name}</span>
                    <span className="text-[10px] text-slate-400 truncate">{item.displayName}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Option 3: Quick Tech Hubs */}
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
            <span>Popular Tech Hubs</span>
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {POPULAR_LOCALITIES.map((hub) => (
              <button
                key={hub.name}
                onClick={() => handleSelectHub(hub)}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/50 hover:bg-emerald-500/20 hover:border-emerald-500/40 text-slate-200 border border-white/5 text-xs font-semibold transition-all text-left"
              >
                <span className="truncate">{hub.name}</span>
                <span className="text-[10px] text-emerald-400 font-bold shrink-0 ml-1">Select</span>
              </button>
            ))}
          </div>
        </div>

        {/* Pro-Tip on Draggable Pin */}
        <div className="mt-4 pt-3 border-t border-white/10 text-center">
          <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
            <span>💡</span>
            <span>You can also <strong>drag and drop the blue pin</strong> on the map anytime for micro-calibration!</span>
          </p>
        </div>
      </div>
    </div>
  );
}
