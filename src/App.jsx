import React, { useState, useEffect, useCallback } from 'react';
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
import { getJobsNearby } from './services/jobService';
import { reverseGeocode, getAccurateLocation } from './services/geocodingService';
import { INITIAL_HUBS } from './data/demoJobs';
import { Compass, Sparkles, CheckCircle2 } from 'lucide-react';

export default function App() {
  // Default coordinates: Bengaluru Koramangala tech hub (or SF / user GPS)
  const [currentCenter, setCurrentCenter] = useState({
    lat: 12.9352,
    lon: 77.6245
  });
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [currentLocationName, setCurrentLocationName] = useState('Bengaluru, India');
  const [selectedRadius, setSelectedRadius] = useState(25000); // 25km default
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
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
  const [querySource, setQuerySource] = useState('Spatial Engine');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Load jobs based on coordinates, radius, and filters
  const loadNearbyJobs = useCallback(async (lat, lon, radius, currentFilters, query) => {
    setIsScanning(true);
    try {
      const result = await getJobsNearby(lat, lon, radius, {
        ...currentFilters,
        searchQuery: query
      });

      setJobs(result.jobs);
      setQueryLatency(result.queryLatencyMs);
      setQuerySource(result.source);
    } catch (err) {
      console.error('Failed to load nearby jobs:', err);
    } finally {
      setTimeout(() => setIsScanning(false), 600);
    }
  }, []);

  // Center change handler
  const updateCenter = useCallback(async (lat, lon, name = null, accuracy = null) => {
    setCurrentCenter({ lat, lon });
    if (accuracy) setGpsAccuracy(accuracy);
    loadNearbyJobs(lat, lon, selectedRadius, filters, searchQuery);

    if (name) {
      setCurrentLocationName(name);
    } else {
      const locName = await reverseGeocode(lat, lon);
      setCurrentLocationName(locName);
    }
  }, [selectedRadius, filters, searchQuery, loadNearbyJobs]);

  // High Accuracy GPS Geolocation Trigger
  const handleLocateMe = useCallback(async () => {
    setIsLocating(true);
    try {
      const loc = await getAccurateLocation();
      setIsLocating(false);
      await updateCenter(loc.lat, loc.lon, loc.city ? `${loc.city}, ${loc.country || ''}` : null, loc.accuracy);
      
      if (loc.source === 'gps') {
        showToast(`📍 Found accurate GPS location (±${loc.accuracy}m accuracy)`);
      } else if (loc.source === 'ip') {
        showToast(`📍 Centered on your area (${loc.city || 'Detected Location'})`);
      }
    } catch (err) {
      setIsLocating(false);
      console.error('Locate me error:', err);
    }
  }, [updateCenter]);

  // Initial load: start with default jobs immediately, then request high accuracy location
  useEffect(() => {
    loadNearbyJobs(currentCenter.lat, currentCenter.lon, selectedRadius, filters, searchQuery);
    handleLocateMe();
  }, []);

  // Re-fetch when radius, filters, or search query changes
  useEffect(() => {
    loadNearbyJobs(currentCenter.lat, currentCenter.lon, selectedRadius, filters, searchQuery);
  }, [selectedRadius, filters, searchQuery, currentCenter.lat, currentCenter.lon, loadNearbyJobs]);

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
      
      {/* 1. Fullscreen Interactive Map Canvas */}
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
        onMapCenterChange={(lat, lon) => updateCenter(lat, lon)}
      />

      {/* 2. Radar Scan Sweep Animation */}
      <RadarScanEffect isScanning={isScanning} />

      {/* 3. Floating GPS Locate Target Button (Matching image) */}
      <GpsLocateButton
        onLocate={handleLocateMe}
        isLocating={isLocating}
        accuracy={gpsAccuracy}
      />

      {/* 4. Top Toast Notification */}
      {toastMessage && (
        <div className="absolute top-24 inset-x-0 mx-auto w-max max-w-sm z-40 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-auto">
          <div className="flex items-center gap-2 px-4 py-2 rounded-2xl glass-panel shadow-glass-dark border border-emerald-500/40 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* 5. Top Floating Navigation & Search Bar (Uber / Apple Maps Style) */}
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
              PostGIS
            </span>
          </div>

          <StatsPill
            latencyMs={queryLatency}
            verifiedCount={verifiedCount}
            source={querySource}
          />
        </div>

        {/* Floating Search Pill */}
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

      {/* 6. Draggable Apple Maps Style Bottom Drawer */}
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

      {/* 7. Job Detail Modal */}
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

      {/* 8. Report Scam Modal */}
      {reportingJob && (
        <ReportScamModal
          job={reportingJob}
          onClose={() => setReportingJob(null)}
        />
      )}
    </div>
  );
}
