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
import LocationPromptModal from './components/LocationPromptModal';
import LocationPermissionBanner from './components/LocationPermissionBanner';
import { useLiveLocation } from './hooks/useLiveLocation';
import { fetchLiveNearbyJobs } from './services/jobsApi';
import { reverseGeocode } from './services/geocodingService';
import { calculateDistanceMeters } from './services/jobService';
import { Compass, CheckCircle2, Loader2, Target, Crosshair, MapPin } from 'lucide-react';

export default function App() {
  // 1. User's FIXED physical / calibrated coordinates (where the blue pin stays anchored)
  const [userLocation, setUserLocation] = useState({
    lat: 12.9352,
    lon: 77.6245
  });

  // 2. Map viewport camera center (updates freely as user pans around without moving the blue pin)
  const [viewportCenter, setViewportCenter] = useState({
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
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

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

  const [flyToTrigger, setFlyToTrigger] = useState(0);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Real-Time Job Fetching pipeline (triggered on user location update, radius/filter change)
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

  // Update FIXED User Location & recalculate all distances & commute times
  const updateFixedUserLocation = useCallback(async (lat, lon, name = null, accuracy = null, shouldFly = true) => {
    setUserLocation({ lat, lon });
    setViewportCenter({ lat, lon });
    if (accuracy) setGpsAccuracy(accuracy);
    if (shouldFly) setFlyToTrigger(prev => prev + 1);

    // Recalculate all distances and commute times relative to this calibrated fixed spot
    loadNearbyJobs(lat, lon, selectedRadius, filters, searchQuery);

    if (name) {
      setCurrentLocationName(name);
    } else {
      const locName = await reverseGeocode(lat, lon);
      setCurrentLocationName(locName);
    }
  }, [selectedRadius, filters, searchQuery, loadNearbyJobs]);

  // Handle manual calibration via draggable blue user pin
  const handleUserPinDragEnd = useCallback((lat, lon) => {
    updateFixedUserLocation(lat, lon, null, 25, false);
    setLocationSource('manual');
    showToast(`📍 Location calibrated: [${lat.toFixed(4)}, ${lon.toFixed(4)}]`);
  }, [updateFixedUserLocation]);

  // Handle locality picker selection (instant jump with map.flyTo)
  const handleLocalitySelect = useCallback((hub) => {
    updateFixedUserLocation(hub.lat, hub.lon, hub.name, 100, true);
    setLocationSource('locality');
    showToast(`🚀 Flying to ${hub.name}...`);
  }, [updateFixedUserLocation]);

  // Handle location ready from useLiveLocation
  const handleLocationReady = useCallback((loc) => {
    console.log("📍 Real Location Acquired:", loc);
    setUserLocation({ lat: loc.lat, lon: loc.lon });
    setViewportCenter({ lat: loc.lat, lon: loc.lon });
    setGpsAccuracy(loc.accuracy);
    setLocationSource(loc.source);
    setFlyToTrigger(prev => prev + 1);

    // Fetch jobs & calculate commute matrix
    loadNearbyJobs(loc.lat, loc.lon, selectedRadius, filters, searchQuery);

    // Reverse geocode locality
    reverseGeocode(loc.lat, loc.lon).then(name => {
      if (name) setCurrentLocationName(name);
    });

    if (loc.source === 'gps') {
      showToast(`📍 High-Accuracy GPS Acquired (±${loc.accuracy}m)`);
    } else if (loc.source === 'ip') {
      showToast(`📍 Centered on your area: ${loc.city || 'Detected Area'}`);
    }
  }, [selectedRadius, filters, searchQuery, loadNearbyJobs]);

  // Hook prompts for browser location permission and provides requestGpsPosition
  const { permissionState, requestGpsPosition } = useLiveLocation(handleLocationReady);

  // Map panning movement handler: ONLY updates viewportCenter, NEVER moves the blue user pin!
  const handleMapViewportChange = useCallback((lat, lon) => {
    setViewportCenter({ lat, lon });
  }, []);

  // Re-fetch when radius, filters, or search query changes
  useEffect(() => {
    loadNearbyJobs(userLocation.lat, userLocation.lon, selectedRadius, filters, searchQuery);
  }, [selectedRadius, filters, searchQuery, userLocation.lat, userLocation.lon, loadNearbyJobs]);

  // Manual Locate Me button click
  const handleLocateMe = async () => {
    setIsLocating(true);
    if (!navigator.geolocation) {
      setIsLocating(false);
      showToast('⚠️ Geolocation not supported by browser');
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
        console.warn('GPS prompt error:', error.message);
        setIsLocationModalOpen(true);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  // Re-center camera back to user pin
  const handleRecenterOnUserPin = () => {
    setViewportCenter(userLocation);
    setFlyToTrigger(prev => prev + 1);
    showToast('📍 Re-centered on your location');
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

  // Check if camera viewport is far from the user's fixed blue pin
  const pannedDistanceMeters = calculateDistanceMeters(
    userLocation.lat,
    userLocation.lon,
    viewportCenter.lat,
    viewportCenter.lon
  );
  const isPannedFar = pannedDistanceMeters > 3000;

  return (
    <div className="relative w-full h-full min-h-screen overflow-hidden bg-slate-950 font-sans text-slate-100 select-none">
      
      {/* 1. Fullscreen Interactive Map Canvas (Blue pin stays 100% FIXED at userLocation) */}
      <MapView
        userLocation={userLocation}
        accuracy={gpsAccuracy}
        jobs={jobs}
        selectedJob={selectedJob}
        onSelectJob={(job) => {
          setSelectedJob(job);
          setDetailedJob(job);
        }}
        radiusMeters={selectedRadius}
        onMapCenterChange={handleMapViewportChange}
        onUserPinDragEnd={handleUserPinDragEnd}
        flyToTrigger={flyToTrigger}
      />

      {/* 2. Radar Scan Sweep Animation */}
      <RadarScanEffect isScanning={isScanning} />

      {/* 3. Floating Re-Center Button when user pans away from their blue pin */}
      {isPannedFar && (
        <div className="absolute bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 z-30 pointer-events-auto animate-in fade-in slide-in-from-bottom-2 duration-200">
          <button
            onClick={handleRecenterOnUserPin}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600/90 hover:bg-blue-500 text-white font-bold text-xs shadow-xl shadow-blue-900/50 backdrop-blur-md border border-blue-400/40 transition-all active:scale-95"
          >
            <Target className="w-4 h-4 text-blue-200 animate-spin-slow" />
            <span>Re-center on My Location</span>
          </button>
        </div>
      )}

      {/* 4. Floating Google Maps Style Crosshair Locate Button */}
      <GpsLocateButton
        onLocate={handleLocateMe}
        isLocating={isLocating}
        accuracy={gpsAccuracy}
        source={locationSource}
      />

      {/* 5. Real-Time Scanning Pill (Top Indicator) */}
      {isScanning && (
        <div className="absolute top-20 inset-x-0 mx-auto w-max z-40 animate-in fade-in slide-in-from-top-3 duration-200 pointer-events-none">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 backdrop-blur-md border border-emerald-500/40 text-xs font-semibold text-emerald-300 shadow-glass">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
            <span>Scanning area for jobs...</span>
          </div>
        </div>
      )}

      {/* 6. Top Toast Notification */}
      {toastMessage && (
        <div className="absolute top-24 inset-x-0 mx-auto w-max max-w-sm z-40 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-auto">
          <div className="flex items-center gap-2 px-4 py-2 rounded-2xl glass-panel shadow-glass-dark border border-blue-500/40 text-xs font-semibold text-blue-200">
            <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* 7. Top Floating Navigation & Search Bar (Uber / Apple Maps Style) */}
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

          <div className="flex items-center gap-1.5">
            {/* Accuracy Calibrate Quick Action Pill */}
            <button
              onClick={() => setIsLocationModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-2xl glass-panel shadow-glass text-xs font-semibold text-blue-300 hover:text-white border border-blue-500/30 hover:border-blue-400 transition-all pointer-events-auto"
              title="Calibrate exact location"
            >
              <Crosshair className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-[11px] hidden sm:inline">Calibrate Spot</span>
            </button>

            <StatsPill
              latencyMs={queryLatency}
              verifiedCount={verifiedCount}
              source={querySource}
            />
          </div>
        </div>

        {/* Floating High-Visibility GPS Permission & Locality Banner */}
        <LocationPermissionBanner
          permissionState={permissionState}
          source={locationSource}
          onGrantGps={requestGpsPosition}
          onOpenManualModal={() => setIsLocationModalOpen(true)}
        />

        {/* Floating Search Pill with Address Autocomplete & Quick Tech Hubs */}
        <SearchBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onLocationSelect={handleLocalitySelect}
          onLocateUser={requestGpsPosition}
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

      {/* 8. Draggable Apple Maps Style Bottom Drawer */}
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

      {/* 9. Job Detail Modal */}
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

      {/* 10. Report Scam Modal */}
      {reportingJob && (
        <ReportScamModal
          job={reportingJob}
          onClose={() => setReportingJob(null)}
        />
      )}

      {/* 11. Location Calibration & Accuracy Prompt Modal */}
      <LocationPromptModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onLocateGPS={handleLocateMe}
        isLocating={isLocating}
        onSelectLocation={handleLocalitySelect}
        currentLocationName={currentLocationName}
        source={locationSource}
        accuracy={gpsAccuracy}
      />
    </div>
  );
}
