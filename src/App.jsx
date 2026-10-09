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
import { useUserLocation } from './hooks/useUserLocation';
import { fetchLiveNearbyJobs } from './services/jobsApi';
import { reverseGeocode } from './services/geocodingService';
import { INITIAL_HUBS } from './data/demoJobs';
import { Compass, CheckCircle2, Loader2, Radar } from 'lucide-react';

export default function App() {
  // Use the Google Maps dual-strategy location hook (GPS -> IP fallback)
  const { 
    coords: detectedCoords, 
    accuracy: detectedAccuracy, 
    loading: isLocating, 
    source: locationSource, 
    locateUser, 
    setCoords: setHookCoords 
  } = useUserLocation();

  const [currentCenter, setCurrentCenter] = useState(detectedCoords);
  const [gpsAccuracy, setGpsAccuracy] = useState(detectedAccuracy);
  const [currentLocationName, setCurrentLocationName] = useState('Detecting Area...');
  const [selectedRadius, setSelectedRadius] = useState(25000); // 25km default
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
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

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Real-Time Job Fetching pipeline (triggered on map drag/move or location change)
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
      setQuerySource('Adzuna / Live PostGIS');
    } catch (err) {
      console.error('Failed to load real-time nearby jobs:', err);
    } finally {
      setTimeout(() => setIsScanning(false), 450);
    }
  }, []);

  // Update center coordinate & reverse geocode
  const updateCenter = useCallback(async (lat, lon, name = null, accuracy = null) => {
    setCurrentCenter({ lat, lon });
    setHookCoords({ lat, lon });
    if (accuracy) setGpsAccuracy(accuracy);
    loadNearbyJobs(lat, lon, selectedRadius, filters, searchQuery);

    if (name) {
      setCurrentLocationName(name);
    } else {
      const locName = await reverseGeocode(lat, lon);
      setCurrentLocationName(locName);
    }
  }, [selectedRadius, filters, searchQuery, loadNearbyJobs, setHookCoords]);

  // Debounced handler for Map movement (800ms debounce to avoid API spam while dragging)
  const handleMapLocationChange = useCallback((lat, lon) => {
    if (moveDebounceTimer.current) {
      clearTimeout(moveDebounceTimer.current);
    }

    moveDebounceTimer.current = setTimeout(() => {
      updateCenter(lat, lon);
    }, 800);
  }, [updateCenter]);

  // Sync when hook acquires initial location
  useEffect(() => {
    if (detectedCoords && (detectedCoords.lat !== currentCenter.lat || detectedCoords.lon !== currentCenter.lon)) {
      updateCenter(detectedCoords.lat, detectedCoords.lon, null, detectedAccuracy);
      if (locationSource === 'gps') {
        showToast(`📍 GPS locked with ±${detectedAccuracy}m precision`);
      } else if (locationSource === 'ip') {
        showToast(`📍 Centered on your area`);
      }
    }
  }, [detectedCoords, detectedAccuracy, locationSource]);

  // Re-fetch when radius, filters, or search query changes
  useEffect(() => {
    loadNearbyJobs(currentCenter.lat, currentCenter.lon, selectedRadius, filters, searchQuery);
  }, [selectedRadius, filters, searchQuery, currentCenter.lat, currentCenter.lon, loadNearbyJobs]);

  // Trigger Locate Me using hook
  const handleLocateMe = async () => {
    const res = await locateUser(true);
    if (res && res.coords) {
      await updateCenter(res.coords.lat, res.coords.lon, null, res.accuracy);
      if (res.source === 'gps') {
        showToast(`📍 Found exact GPS location (±${res.accuracy}m accuracy)`);
      } else if (res.source === 'ip') {
        showToast(`📍 Centered on your area`);
      }
    }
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
      
      {/* 1. Fullscreen Interactive Map Canvas (Live MapEvents on moveend) */}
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

        {/* Floating Search Pill with Address Autocomplete */}
        <SearchBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onLocationSelect={(hub) => updateCenter(hub.lat, hub.lon, hub.name)}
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
