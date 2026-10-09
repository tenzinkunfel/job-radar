import React, { useState, useEffect, useCallback, useRef } from 'react';
import MapView from './components/MapView';
import SearchBar from './components/SearchBar';
import RadiusSelector from './components/RadiusSelector';
import FilterBar from './components/FilterBar';
import JobBottomSheet from './components/JobBottomSheet';
import JobDetailModal from './components/JobDetailModal';
import ReportScamModal from './components/ReportScamModal';
import RadarScanEffect from './components/RadarScanEffect';
import StatsPill from './components/StatsPill';
import GpsLocateButton from './components/GpsLocateButton';
import { useLiveLocation } from './hooks/useLiveLocation';
import { fetchLiveNearbyJobs } from './services/jobsApi';
import { reverseGeocode } from './services/geocodingService';
import { INITIAL_HUBS } from './data/demoJobs';
import { Compass, CheckCircle2, Loader2 } from 'lucide-react';

export default function App() {
  // Real coordinates state (will be populated immediately by useLiveLocation)
  const [currentCenter, setCurrentCenter] = useState({
    lat: 12.9352,
    lon: 77.6245
  });
  const [gpsAccuracy, setGpsAccuracy] = useState(150);
  const [locationSource, setLocationSource] = useState('detecting');
  const [currentLocationName, setCurrentLocationName] = useState('Detecting Location...');
  const [selectedRadius, setSelectedRadius] = useState(25000); // 25km default
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters state
  const [filters, setFilters] = useState({
    experience: 'all',
    jobType: 'all',
    verifiedOnly: false,
    sortBy: 'distance'
  });

  // Jobs data state
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [detailedJob, setDetailedJob] = useState(null);
  const [reportingJob, setReportingJob] = useState(null);
  const [queryLatency, setQueryLatency] = useState(4);
  const [querySource, setQuerySource] = useState('Real-Time Live Feed');

  const moveDebounceTimer = useRef(null);

  const [flyToTrigger, setFlyToTrigger] = useState(0);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Real-Time Job Fetching pipeline (triggered immediately on real location ready, map movement, or manual calibration)
  const loadNearbyJobs = useCallback(async (lat, lon, radius, currentFilters, query) => {
    setIsScanning(true);
    const startTime = performance.now();
    try {
      const radiusKm = Math.max(2, Math.round(radius / 1000));
      const liveResults = await fetchLiveNearbyJobs({
        lat,
        lon,
        radiusKm,
        role: query && query.trim() ? query.trim() : 'developer'
      });

      // Apply client-side filters
      let processedJobs = [...liveResults];

      if (query && query.trim()) {
        const q = query.toLowerCase().trim();
        processedJobs = processedJobs.filter(j =>
          j.title.toLowerCase().includes(q) ||
          j.company.toLowerCase().includes(q) ||
          (j.tags && j.tags.some(t => t.toLowerCase().includes(q))) ||
          (j.description && j.description.toLowerCase().includes(q))
        );
      }

      if (currentFilters.experience && currentFilters.experience !== 'all') {
        const exp = currentFilters.experience.toLowerCase();
        processedJobs = processedJobs.filter(j =>
          (j.experience_level || '').toLowerCase().includes(exp)
        );
      }

      if (currentFilters.jobType && currentFilters.jobType !== 'all') {
        const type = currentFilters.jobType.toLowerCase();
        processedJobs = processedJobs.filter(j =>
          (j.job_type || '').toLowerCase().includes(type)
        );
      }

      if (currentFilters.verifiedOnly) {
        processedJobs = processedJobs.filter(j => j.is_verified === true && (j.scam_risk_score || 0) < 30);
      }

      // Sorting
      if (currentFilters.sortBy === 'salary') {
        processedJobs.sort((a, b) => (b.salary_range || '').localeCompare(a.salary_range || ''));
      } else if (currentFilters.sortBy === 'risk') {
        processedJobs.sort((a, b) => (a.scam_risk_score || 0) - (b.scam_risk_score || 0));
      } else {
        processedJobs.sort((a, b) => (a.distance_meters || 0) - (b.distance_meters || 0));
      }

      const latency = Math.max(4, Math.round(performance.now() - startTime));
      setJobs(processedJobs);
      setQueryLatency(latency);
      setQuerySource('Live PostGIS / Feed');
    } catch (err) {
      console.error('Failed to load real-time nearby jobs:', err);
    } finally {
      setTimeout(() => setIsScanning(false), 450);
    }
  }, []);

  // Update center coordinate, recalculate distances & commute times, and reverse geocode
  const updateCenter = useCallback(async (lat, lon, name = null, accuracy = null, shouldFly = false) => {
    setCurrentCenter({ lat, lon });
    if (accuracy) setGpsAccuracy(accuracy);
    if (shouldFly) setFlyToTrigger(prev => prev + 1);

    // Recalculate all distances and commute times for this calibrated position
    loadNearbyJobs(lat, lon, selectedRadius, filters, searchQuery);

    if (name) {
      setCurrentLocationName(name);
    } else {
      const locName = await reverseGeocode(lat, lon);
      setCurrentLocationName(locName);
    }
  }, [selectedRadius, filters, searchQuery, loadNearbyJobs]);

  // Handle manual calibration via draggable user pin
  const handleUserPinDragEnd = useCallback((lat, lon) => {
    updateCenter(lat, lon, null, null, false);
    showToast(`📍 Location calibrated: [${lat.toFixed(4)}, ${lon.toFixed(4)}]`);
  }, [updateCenter]);

  // Handle locality picker selection (instant jump with map.flyTo)
  const handleLocalitySelect = useCallback((hub) => {
    updateCenter(hub.lat, hub.lon, hub.name, 100, true);
    showToast(`🚀 Flying to ${hub.name}...`);
  }, [updateCenter]);

  // Handle location ready from useLiveLocation
  const handleLocationReady = useCallback((loc) => {
    console.log("📍 Location Ready Handler invoked:", loc);
    setCurrentCenter({ lat: loc.lat, lon: loc.lon });
    setGpsAccuracy(loc.accuracy);
    setLocationSource(loc.source);
    setFlyToTrigger(prev => prev + 1);

    // Immediately fetch jobs & calculate commute matrix
    loadNearbyJobs(loc.lat, loc.lon, selectedRadius, filters, searchQuery);

    // Reverse geocode locality
    reverseGeocode(loc.lat, loc.lon).then(name => {
      if (name) setCurrentLocationName(name);
    });

    if (loc.source === 'gps') {
      showToast(`📍 Real GPS Acquired (±${loc.accuracy}m precision)`);
    } else if (loc.source === 'ip') {
      showToast(`📍 Centered on your area: ${loc.city || 'Detected Location'}`);
    }
  }, [selectedRadius, filters, searchQuery, loadNearbyJobs]);

  // Hook prompts for browser location permission on mount
  useLiveLocation(handleLocationReady);

  // Debounced handler for Map panning movement
  const handleMapLocationChange = useCallback((lat, lon) => {
    if (moveDebounceTimer.current) {
      clearTimeout(moveDebounceTimer.current);
    }

    moveDebounceTimer.current = setTimeout(() => {
      updateCenter(lat, lon, null, null, false);
    }, 800);
  }, [updateCenter]);

  // Re-fetch when radius, filters, or search query changes
  useEffect(() => {
    loadNearbyJobs(currentCenter.lat, currentCenter.lon, selectedRadius, filters, searchQuery);
  }, [selectedRadius, filters, searchQuery, currentCenter.lat, currentCenter.lon, loadNearbyJobs]);

  // Manual Locate Me button click
  const handleLocateMe = async () => {
    setIsLocating(true);
    if (!navigator.geolocation) {
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        handleLocationReady({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy),
          source: 'gps'
        });
      },
      (error) => {
        setIsLocating(false);
        fetch('https://ipapi.co/json/')
          .then(res => res.json())
          .then(data => {
            if (data.latitude && data.longitude) {
              handleLocationReady({
                lat: parseFloat(data.latitude),
                lon: parseFloat(data.longitude),
                accuracy: 5000,
                city: data.city,
                source: 'ip'
              });
            }
          })
          .catch(e => console.error(e));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Filter change helper
  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters({
      experience: 'all',
      jobType: 'all',
      verifiedOnly: false,
      sortBy: 'distance'
    });
    setSearchQuery('');
  };

  const hasActiveFilters = filters.experience !== 'all' || filters.jobType !== 'all' || filters.verifiedOnly || filters.sortBy !== 'distance' || Boolean(searchQuery);
  const verifiedCount = jobs.filter(j => j.is_verified && (j.scam_risk_score || 0) < 30).length;

  return (
    <div className="relative w-full h-full min-h-screen overflow-hidden bg-slate-950 font-sans text-slate-100 select-none">
      
      {/* 1. Fullscreen Interactive Map Canvas (Live MapEvents on moveend + Draggable Calibration Pin) */}
      <MapView
        userLocation={currentCenter}
        accuracy={gpsAccuracy}
        jobs={jobs}
        selectedJob={selectedJob}
        onSelectJob={(job) => {
          setSelectedJob(job);
          setDetailedJob(job);
        }}
        radiusMeters={selectedRadius}
        onMapCenterChange={handleMapLocationChange}
        onUserPinDragEnd={handleUserPinDragEnd}
        flyToTrigger={flyToTrigger}
      />

      {/* 2. Radar Scan Sweep Animation */}
      <RadarScanEffect isScanning={isScanning} />

      {/* 3. Floating Google Maps Style Crosshair Locate Button */}
      <GpsLocateButton
        onLocate={handleLocateMe}
        isLocating={isLocating}
        accuracy={gpsAccuracy}
        source={locationSource}
      />

      {/* 4. Real-Time Scanning Pill (Top Indicator) */}
      {isScanning && (
        <div className="absolute top-20 inset-x-0 mx-auto w-max z-40 animate-in fade-in slide-in-from-top-3 duration-200 pointer-events-none">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 backdrop-blur-md border border-emerald-500/40 text-xs font-semibold text-emerald-300 shadow-glass">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
            <span>Scanning area for jobs...</span>
          </div>
        </div>
      )}

      {/* 5. Top Toast Notification */}
      {toastMessage && (
        <div className="absolute top-24 inset-x-0 mx-auto w-max max-w-sm z-40 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-auto">
          <div className="flex items-center gap-2 px-4 py-2 rounded-2xl glass-panel shadow-glass-dark border border-blue-500/40 text-xs font-semibold text-blue-200">
            <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* 6. Top Floating Navigation & Search Bar (Uber / Apple Maps Style) */}
      <div className="absolute top-0 inset-x-0 p-3 sm:p-4 z-30 flex flex-col items-center gap-2 pointer-events-none">
        
        {/* Brand Header & Status Pill */}
        <div className="w-full max-w-xl flex items-center justify-between pointer-events-auto">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl glass-panel shadow-glass border border-white/10">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
              <Compass className="w-4 h-4 text-emerald-400 animate-spin" style={{ animationDuration: '10s' }} />
            </div>
            <span className="font-extrabold text-sm tracking-tight text-white">
              Job<span className="text-emerald-400">Radar</span>
            </span>
            <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
              Live Feed
            </span>
          </div>

          <StatsPill
            latencyMs={queryLatency}
            verifiedCount={verifiedCount}
            source={querySource}
          />
        </div>

        {/* Floating Search Pill with Address Autocomplete & Quick Tech Hubs */}
        <SearchBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onLocationSelect={handleLocalitySelect}
          onLocateUser={handleLocateMe}
          isLocating={isLocating}
          currentLocationName={currentLocationName}
          toggleFilters={() => setShowFilters(!showFilters)}
          hasActiveFilters={hasActiveFilters}
          jobCount={jobs.length}
        />

        {/* Slide-down Filter Panel */}
        {showFilters && (
          <FilterBar
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
          />
        )}

        {/* Radius Selector Floating Pill */}
        <div className="pointer-events-auto mt-0.5">
          <RadiusSelector
            selectedRadius={selectedRadius}
            onSelectRadius={setSelectedRadius}
          />
        </div>
      </div>

      {/* 7. Draggable Apple Maps Style Bottom Drawer */}
      <JobBottomSheet
        jobs={jobs}
        selectedJob={selectedJob}
        onSelectJob={(job) => {
          setSelectedJob(job);
        }}
        onOpenDetails={(job) => {
          setSelectedJob(job);
          setDetailedJob(job);
        }}
        radiusMeters={selectedRadius}
        onReportScam={(job) => setReportingJob(job)}
      />

      {/* 8. Job Detail Modal */}
      {detailedJob && (
        <JobDetailModal
          job={detailedJob}
          onClose={() => setDetailedJob(null)}
          onReportScam={(job) => {
            setDetailedJob(null);
            setReportingJob(job);
          }}
        />
      )}

      {/* 9. Report Scam Modal */}
      {reportingJob && (
        <ReportScamModal
          job={reportingJob}
          onClose={() => setReportingJob(null)}
        />
      )}
    </div>
  );
}
