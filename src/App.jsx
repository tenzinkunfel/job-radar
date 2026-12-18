import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createScope, animate } from 'animejs';
import { prefersReducedMotion } from './utils/motion';
import MapView from './components/MapView';
import SearchBar from './components/SearchBar';
import RadiusSelector from './components/RadiusSelector';
import FilterBar from './components/FilterBar';
import JobBottomSheet from './components/JobBottomSheet';
import JobDetailModal from './components/JobDetailModal';
import ReportScamModal from './components/ReportScamModal';
import RadarScanEffect from './components/RadarScanEffect';
import StatsPill from './components/StatsPill';
import LocationPromptModal from './components/LocationPromptModal';
import { fetchLiveNearbyJobs, fetchHiringNewsForCity } from './services/jobsApi';
import { reverseGeocode, fetchSurroundingLandmarks } from './services/geocodingService';
import { calculateDistanceMeters } from './services/jobService';
import { Compass, CheckCircle2, Loader2, Target, MapPin, RefreshCw } from 'lucide-react';

const DEFAULT_LANDMARK = {
  name: 'Koramangala 4th Block, Bengaluru',
  lat: 12.9352,
  lon: 77.6245
};

export default function App() {
  const [selectedLandmark, setSelectedLandmark] = useState({
    lat: DEFAULT_LANDMARK.lat,
    lon: DEFAULT_LANDMARK.lon
  });

  const [viewportCenter, setViewportCenter] = useState({
    lat: DEFAULT_LANDMARK.lat,
    lon: DEFAULT_LANDMARK.lon
  });

  const [currentLocationName, setCurrentLocationName] = useState(DEFAULT_LANDMARK.name);
  const [selectedRadius, setSelectedRadius] = useState(25000);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [isLandmarkModalOpen, setIsLandmarkModalOpen] = useState(false);
  const [nearbyLandmarks, setNearbyLandmarks] = useState([]);
  const [isLoadingLandmarks, setIsLoadingLandmarks] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState('');
  const [newsArticles, setNewsArticles] = useState([]);
  const [isLoadingNews, setIsLoadingNews] = useState(false);

  const [filters, setFilters] = useState({
    experience: 'all',
    jobType: 'all',
    source: 'all',
    verifiedOnly: false,
    includeRemote: true,
    sortBy: 'distance'
  });

  const [jobs, setJobs] = useState([]);
  const [feedMeta, setFeedMeta] = useState({
    physicalCount: 0,
    remoteCount: 0,
    totalPoolCount: 0,
    sourceStats: null
  });
  const [selectedJob, setSelectedJob] = useState(null);
  const [detailedJob, setDetailedJob] = useState(null);
  const [reportingJob, setReportingJob] = useState(null);
  const [queryLatency, setQueryLatency] = useState(4);
  const [flyToTrigger, setFlyToTrigger] = useState(0);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const loadNearbyJobs = useCallback(async (lat, lon, radius, currentFilters, query, forceRefresh = false) => {
    setIsScanning(true);
    const startTime = performance.now();
    try {
      const radiusKm = Math.max(2, Math.round(radius / 1000));
      const result = await fetchLiveNearbyJobs({
        lat,
        lon,
        radiusKm,
        includeRemote: currentFilters.includeRemote,
        forceRefresh
      });

      let processedJobs = [...(result.jobs || [])];

      if (query && query.trim()) {
        const q = query.toLowerCase().trim();
        processedJobs = processedJobs.filter(j =>
          j.title.toLowerCase().includes(q) ||
          j.company.toLowerCase().includes(q) ||
          (j.location_name && j.location_name.toLowerCase().includes(q)) ||
          (j.ats_source && j.ats_source.toLowerCase().includes(q)) ||
          (j.tags && j.tags.some(t => t.toLowerCase().includes(q))) ||
          (j.description && j.description.toLowerCase().includes(q))
        );
      }

      if (currentFilters.experience && currentFilters.experience !== 'all') {
        const exp = currentFilters.experience.toLowerCase().replace(/[^a-z0-9]/g, '');
        processedJobs = processedJobs.filter(j => {
          const jobExp = (j.experience_level || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return jobExp.includes(exp) ||
            (exp.includes('entry') && (jobExp.includes('entry') || jobExp.includes('fresher') || jobExp.includes('junior'))) ||
            (exp.includes('intern') && jobExp.includes('intern')) ||
            (exp.includes('grad') && (jobExp.includes('grad') || jobExp.includes('entry')));
        });
      }

      if (currentFilters.jobType && currentFilters.jobType !== 'all') {
        const type = currentFilters.jobType.toLowerCase().replace(/[^a-z0-9]/g, '');
        processedJobs = processedJobs.filter(j => {
          const jobType = (j.job_type || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return jobType.includes(type) || type.includes(jobType);
        });
      }

      if (currentFilters.verifiedOnly) {
        processedJobs = processedJobs.filter(j => j.is_verified === true && (j.scam_risk_score || 0) < 30);
      }

      if (currentFilters.source && currentFilters.source !== 'all') {
        const srcFilter = currentFilters.source.toLowerCase();
        processedJobs = processedJobs.filter(j => {
          const ats = (j.ats_source || '').toLowerCase();
          const cat = (j.source_category || '').toLowerCase();
          if (srcFilter === 'arbeitnow') return ats.includes('arbeitnow');
          if (srcFilter === 'hacker news') return ats.includes('hacker news') || ats.includes('hn jobs');
          if (srcFilter === 'oss') return cat === 'open source';
          if (srcFilter === 'ats') return cat === 'official ats';
          return true;
        });
      }

      if (currentFilters.sortBy === 'salary') {
        processedJobs.sort((a, b) => (b.salary_range || '').localeCompare(a.salary_range || ''));
      } else if (currentFilters.sortBy === 'risk') {
        processedJobs.sort((a, b) => (a.scam_risk_score || 0) - (b.scam_risk_score || 0));
      } else {
        processedJobs.sort((a, b) => (a.distance_meters ?? Number.MAX_SAFE_INTEGER) - (b.distance_meters ?? Number.MAX_SAFE_INTEGER));
      }

      const latency = Math.max(4, Math.round(performance.now() - startTime));
      setJobs(processedJobs);
      setFeedMeta({
        physicalCount: processedJobs.filter(j => j.is_map_pinned).length,
        remoteCount: processedJobs.filter(j => !j.is_map_pinned).length,
        totalPoolCount: result.totalPoolCount || 0,
        sourceStats: result.sourceStats || null
      });
      setQueryLatency(latency);
    } catch (err) {
      console.error('Failed to load nearby jobs:', err);
    } finally {
      setTimeout(() => setIsScanning(false), 300);
    }
  }, []);

  const updateLandmarkLocation = useCallback(async (lat, lon, name = null, shouldFly = true) => {
    setSelectedLandmark({ lat, lon });
    setViewportCenter({ lat, lon });
    if (shouldFly) setFlyToTrigger(prev => prev + 1);

    if (name) {
      setCurrentLocationName(name);
    } else {
      const locName = await reverseGeocode(lat, lon);
      setCurrentLocationName(locName);
    }
  }, []);

  const handleLandmarkPinDragEnd = useCallback((lat, lon) => {
    updateLandmarkLocation(lat, lon, null, false);
    showToast(`Landmark moved to ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
  }, [updateLandmarkLocation]);

  const handleLandmarkSelect = useCallback((landmark) => {
    updateLandmarkLocation(landmark.lat, landmark.lon, landmark.name, true);
    showToast(`Landmark set to ${landmark.name}`);
  }, [updateLandmarkLocation]);

  const handleMapViewportChange = useCallback((lat, lon) => {
    setViewportCenter({ lat, lon });
  }, []);

  // Re-fetch/filter when landmark, radius, filters, or search query changes
  const loadWithFilters = useCallback(() => {
    loadNearbyJobs(selectedLandmark.lat, selectedLandmark.lon, selectedRadius, filters, searchQuery);
  }, [selectedRadius, filters, searchQuery, selectedLandmark.lat, selectedLandmark.lon, loadNearbyJobs]);

  useEffect(() => {
    loadWithFilters();
  }, [loadWithFilters]);

  useEffect(() => {
    let cancelled = false;
    setIsLoadingLandmarks(true);
    setSelectedCompanyFilter('');
    fetchSurroundingLandmarks(selectedLandmark.lat, selectedLandmark.lon, currentLocationName)
      .then((results) => {
        if (!cancelled) setNearbyLandmarks(results);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLandmarks(false);
      });

    setIsLoadingNews(true);
    fetchHiringNewsForCity(currentLocationName)
      .then((articles) => {
        if (!cancelled) setNewsArticles(articles);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingNews(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLandmark.lat, selectedLandmark.lon, currentLocationName]);

  const handleRefreshFeeds = () => {
    showToast('Refreshing live job feeds');
    loadNearbyJobs(selectedLandmark.lat, selectedLandmark.lon, selectedRadius, filters, searchQuery, true);
  };

  const handleRecenterOnLandmark = () => {
    setViewportCenter(selectedLandmark);
    setFlyToTrigger(prev => prev + 1);
    showToast(`Centered on ${currentLocationName}`);
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters({
      experience: 'all',
      jobType: 'all',
      source: 'all',
      verifiedOnly: false,
      includeRemote: true,
      sortBy: 'distance'
    });
    setSearchQuery('');
  };

  const topControlsRef = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion() || !topControlsRef.current) return;
    const scope = createScope({ root: topControlsRef }).add(() => {
      animate('.top-bar-item', {
        opacity: [0, 1],
        translateY: [-8, 0],
        duration: 360,
        ease: 'outCubic',
        onComplete: (anim) => {
          for (const target of anim.targets || []) {
            target.style.transform = '';
          }
        }
      });
    });
    return () => scope.revert();
  }, []);

  const hasActiveFilters =
    filters.experience !== 'all' ||
    filters.jobType !== 'all' ||
    filters.source !== 'all' ||
    filters.verifiedOnly ||
    !filters.includeRemote ||
    filters.sortBy !== 'distance' ||
    Boolean(searchQuery);

  const verifiedCount = jobs.filter(j => j.is_verified && (j.scam_risk_score || 0) < 30).length;

  const pannedDistanceMeters = calculateDistanceMeters(
    selectedLandmark.lat,
    selectedLandmark.lon,
    viewportCenter.lat,
    viewportCenter.lon
  );
  const isPannedFar = pannedDistanceMeters > 3000;

  const visibleJobs = selectedCompanyFilter
    ? jobs.filter(j => (j.company || '').toLowerCase() === selectedCompanyFilter.toLowerCase())
    : jobs;

  return (
    <div className="relative w-full h-[100dvh] min-h-[100dvh] overflow-hidden bg-[#141415] font-sans text-[#ededed] select-none">
      {/* Fullscreen interactive map canvas */}
      <MapView
        userLocation={selectedLandmark}
        jobs={jobs}
        selectedJob={selectedJob}
        onSelectJob={(job) => {
          setSelectedJob(job);
          setDetailedJob(job);
        }}
        onSelectCompany={(companyName, firstJob) => {
          setSelectedCompanyFilter(companyName);
          setSelectedJob(firstJob);
        }}
        radiusMeters={selectedRadius}
        onMapCenterChange={handleMapViewportChange}
        onUserPinDragEnd={handleLandmarkPinDragEnd}
        flyToTrigger={flyToTrigger}
      />

      {/* Top scan progress bar */}
      <RadarScanEffect isScanning={isScanning} />

      {/* Re-center button when panned far from selected landmark */}
      {isPannedFar && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-30 pointer-events-auto transition-transform duration-200 ease-unslop ${
            isSidebarOpen ? 'md:left-[calc(50%+192px)]' : ''
          }`}
        >
          <button
            onClick={handleRecenterOnLandmark}
            className="flex items-center gap-2 px-4 py-2 rounded-lg panel-surface text-[#ededed] hover:bg-[#19191b] font-medium text-[13px] transition-colors duration-150 ease-unslop cursor-pointer"
          >
            <Target className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
            <span>Re-center on landmark</span>
          </button>
        </div>
      )}

      {/* Scanning indicator */}
      {isScanning && (
        <div
          className={`absolute top-20 inset-x-0 mx-auto w-max z-40 pointer-events-none ${
            isSidebarOpen ? 'md:pl-[384px]' : ''
          }`}
        >
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg panel-surface text-xs font-medium text-[#a1a1a6]">
            <Loader2 className="w-4 h-4 animate-spin text-[#4cc38a]" strokeWidth={1.5} />
            <span>Updating live feeds</span>
          </div>
        </div>
      )}

      {/* Status toast */}
      {toastMessage && (
        <div
          className={`absolute top-24 inset-x-0 mx-auto w-max max-w-sm z-40 pointer-events-auto ${
            isSidebarOpen ? 'md:pl-[384px]' : ''
          }`}
        >
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg panel-surface-deep text-xs font-medium text-[#ededed]">
            <CheckCircle2 className="w-4 h-4 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Top navigation & search controls */}
      <div
        ref={topControlsRef}
        className={`absolute top-0 inset-x-0 p-3 sm:p-4 z-30 flex flex-col items-center gap-2 pointer-events-none transition-[padding] duration-300 ease-unslop ${
          isSidebarOpen ? 'md:pl-[384px]' : ''
        }`}
      >
        {/* Header row */}
        <div className="top-bar-item w-full max-w-xl flex items-center justify-between gap-2 pointer-events-auto">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg panel-surface">
            <Compass className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
            <span className="font-medium text-base leading-none tracking-tight text-[#ededed]">
              JobRadar
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsLandmarkModalOpen(true)}
              aria-label="Select landmark"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg panel-surface text-xs font-medium text-[#ededed] hover:bg-[#19191b] transition-colors duration-150 ease-unslop cursor-pointer"
              title="Select landmark"
            >
              <MapPin className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
              <span className="hidden sm:inline">Select landmark</span>
            </button>

            <button
              onClick={handleRefreshFeeds}
              disabled={isScanning}
              aria-label="Refresh live feeds"
              className="p-2 rounded-lg panel-surface text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#19191b] transition-colors duration-150 ease-unslop cursor-pointer disabled:opacity-50"
              title="Refresh live feeds"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin text-[#4cc38a]' : ''}`} strokeWidth={1.5} />
            </button>

            <StatsPill
              latencyMs={queryLatency}
              verifiedCount={verifiedCount}
              totalPool={feedMeta.totalPoolCount}
              activeFeeds={feedMeta.sourceStats?.activeFeeds || 0}
            />
          </div>
        </div>

        {/* Search & dynamic nearby landmarks */}
        <SearchBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onLocationSelect={handleLandmarkSelect}
          currentLocationName={currentLocationName}
          nearbyLandmarks={nearbyLandmarks}
          isLoadingLandmarks={isLoadingLandmarks}
          toggleFilters={() => setShowFilters(!showFilters)}
          hasActiveFilters={hasActiveFilters}
        />

        {showFilters && (
          <FilterBar
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
          />
        )}

        <div className="pointer-events-auto">
          <RadiusSelector
            selectedRadius={selectedRadius}
            onSelectRadius={setSelectedRadius}
          />
        </div>
      </div>

      {/* Left-docked job sidebar */}
      <JobBottomSheet
        jobs={visibleJobs}
        newsArticles={newsArticles}
        isLoadingNews={isLoadingNews}
        currentLandmarkName={currentLocationName}
        selectedJob={selectedJob}
        selectedCompanyFilter={selectedCompanyFilter}
        onClearCompanyFilter={() => setSelectedCompanyFilter('')}
        onSelectJob={(job) => {
          setSelectedJob(job);
        }}
        onOpenDetails={(job) => {
          setSelectedJob(job);
          setDetailedJob(job);
        }}
        radiusMeters={selectedRadius}
        onExpandRadius={setSelectedRadius}
        onReportScam={(job) => setReportingJob(job)}
        onSidebarOpenChange={setIsSidebarOpen}
      />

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

      {reportingJob && (
        <ReportScamModal
          job={reportingJob}
          onClose={() => setReportingJob(null)}
        />
      )}

      <LocationPromptModal
        isOpen={isLandmarkModalOpen}
        onClose={() => setIsLandmarkModalOpen(false)}
        onSelectLocation={handleLandmarkSelect}
        currentLocationName={currentLocationName}
        nearbyLandmarks={nearbyLandmarks}
        isLoadingLandmarks={isLoadingLandmarks}
      />
    </div>
  );
}
