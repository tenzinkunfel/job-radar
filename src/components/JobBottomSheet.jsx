import React, { useState, useRef, useEffect } from 'react';
import {
  Building2,
  MapPin,
  Car,
  Bus,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Briefcase,
  Minimize2,
  EyeOff,
  Globe,
  Compass,
  Newspaper,
  ExternalLink,
  X
} from 'lucide-react';
import ScamBadge from './ScamBadge';
import { animateCardListEntrance, tweenCount } from '../utils/motion';

/**
 * Left-Docked Job Sidebar (Desktop) / Bottom Sheet (Mobile)
 * Tabs: Local near landmark | Remote | Local hiring news
 */
export default function JobBottomSheet({
  jobs = [],
  newsArticles = [],
  isLoadingNews = false,
  currentLandmarkName = '',
  selectedJob,
  selectedCompanyFilter = '',
  onClearCompanyFilter,
  onSelectJob,
  onOpenDetails,
  radiusMeters,
  onExpandRadius,
  onReportScam,
  onSidebarOpenChange
}) {
  const [snapState, setSnapState] = useState('half'); // 'hidden' | 'peek' | 'half' | 'full'
  const [activeTab, setActiveTab] = useState('local'); // 'local' | 'remote' | 'news'
  const touchStartY = useRef(0);
  const touchStartTime = useRef(0);
  const isDragging = useRef(false);
  const listRef = useRef(null);

  const localJobs = jobs.filter(j => j.is_map_pinned !== false && j.latitude && j.longitude);
  const remoteJobs = jobs.filter(j => j.is_map_pinned === false || !j.latitude);
  const visibleJobs = activeTab === 'local' ? localJobs : remoteJobs;

  const [displayLocalCount, setDisplayLocalCount] = useState(localJobs.length);
  const [displayRemoteCount, setDisplayRemoteCount] = useState(remoteJobs.length);
  const [displayNewsCount, setDisplayNewsCount] = useState(newsArticles.length);
  const prevLocalRef = useRef(localJobs.length);
  const prevRemoteRef = useRef(remoteJobs.length);
  const prevNewsRef = useRef(newsArticles.length);

  useEffect(() => {
    const from = prevLocalRef.current;
    prevLocalRef.current = localJobs.length;
    return tweenCount(from, localJobs.length, setDisplayLocalCount, 300);
  }, [localJobs.length]);

  useEffect(() => {
    const from = prevRemoteRef.current;
    prevRemoteRef.current = remoteJobs.length;
    return tweenCount(from, remoteJobs.length, setDisplayRemoteCount, 300);
  }, [remoteJobs.length]);

  useEffect(() => {
    const from = prevNewsRef.current;
    prevNewsRef.current = newsArticles.length;
    return tweenCount(from, newsArticles.length, setDisplayNewsCount, 300);
  }, [newsArticles.length]);

  const isSidebarExpanded = snapState === 'half' || snapState === 'full';

  useEffect(() => {
    if (onSidebarOpenChange) {
      onSidebarOpenChange(isSidebarExpanded);
    }
  }, [isSidebarExpanded, onSidebarOpenChange]);

  useEffect(() => {
    setActiveTab('local');
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [currentLandmarkName, radiusMeters]);

  useEffect(() => {
    if (selectedCompanyFilter) {
      setActiveTab('local');
      if (snapState === 'hidden' || snapState === 'peek') setSnapState('half');
    }
  }, [selectedCompanyFilter]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  useEffect(() => {
    if (selectedJob && snapState === 'hidden') {
      setSnapState('half');
    }
  }, [selectedJob]);

  useEffect(() => {
    if (snapState === 'peek' || snapState === 'hidden' || isLoadingNews) return;
    const anim = animateCardListEntrance(listRef.current, '.job-card-item');
    return () => {
      if (anim && typeof anim.revert === 'function') anim.revert();
      else if (anim && typeof anim.pause === 'function') anim.pause();
    };
  }, [activeTab, currentLandmarkName, radiusMeters, selectedCompanyFilter, snapState, isLoadingNews]);

  const handleTouchStart = (e) => {
    touchStartY.current = e.touches[0].clientY;
    touchStartTime.current = Date.now();
    isDragging.current = true;
  };

  const handleTouchEnd = (e) => {
    if (!isDragging.current) return;
    isDragging.current = false;

    const touchEndY = e.changedTouches[0].clientY;
    const diff = touchEndY - touchStartY.current;
    const timeDiff = Date.now() - touchStartTime.current;

    if (diff < -40 || (diff < -15 && timeDiff < 250)) {
      if (snapState === 'hidden') setSnapState('peek');
      else if (snapState === 'peek') setSnapState('half');
      else if (snapState === 'half') setSnapState('full');
    } else if (diff > 40 || (diff > 15 && timeDiff < 250)) {
      if (snapState === 'full') setSnapState('half');
      else if (snapState === 'half') setSnapState('peek');
      else if (snapState === 'peek') setSnapState('hidden');
    }
  };

  const handleHideCompletely = (e) => {
    e.stopPropagation();
    setSnapState('hidden');
  };

  const radiusKm = Math.round((radiusMeters || 25000) / 1000);
  const shortLandmark = (currentLandmarkName || 'Landmark').split(',')[0].trim();

  const containerStateClasses =
    snapState === 'hidden'
      ? 'translate-y-[110%] md:translate-y-0 md:-translate-x-[115%] opacity-0 pointer-events-none bottom-0 left-0 right-0 md:top-3 md:bottom-3 md:left-3 md:right-auto md:w-[368px]'
      : snapState === 'peek'
      ? 'translate-y-0 md:translate-x-0 bottom-0 left-0 right-0 h-16 md:top-auto md:bottom-4 md:left-3 md:right-auto md:w-[368px] md:h-auto'
      : snapState === 'full'
      ? 'translate-y-0 md:translate-x-0 bottom-0 left-0 right-0 h-[85vh] md:top-3 md:bottom-3 md:left-3 md:right-auto md:w-[432px] md:h-auto'
      : 'translate-y-0 md:translate-x-0 bottom-0 left-0 right-0 h-[44vh] md:top-3 md:bottom-3 md:left-3 md:right-auto md:w-[368px] md:h-auto';

  return (
    <>
      {snapState === 'hidden' && (
        <div className="fixed bottom-4 left-4 z-30 pointer-events-auto">
          <button
            onClick={() => setSnapState('half')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg panel-surface-deep text-[#ededed] hover:bg-[#19191b] text-[13px] font-medium transition-colors duration-150 ease-unslop cursor-pointer"
          >
            <Briefcase className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
            <span>{shortLandmark}</span>
            <span className="font-mono tabular-nums text-xs text-[#a1a1a6]">
              {localJobs.length}
            </span>
            <ChevronRight className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
          </button>
        </div>
      )}

      <div
        className={`fixed bg-[#0f0f10] border border-[#ededed]/[0.08] rounded-t-2xl md:rounded-2xl shadow-2xl transition-[transform,opacity] duration-300 ease-unslop z-30 flex flex-col pointer-events-auto overflow-hidden ${containerStateClasses}`}
      >
        {/* Header */}
        <div
          className="w-full p-4 flex flex-col select-none border-b border-[#ededed]/[0.08] shrink-0 bg-[#0f0f10]"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            onClick={() => {
              if (snapState === 'peek') setSnapState('half');
              else if (snapState === 'half') setSnapState('full');
              else if (snapState === 'full') setSnapState('peek');
            }}
            className="md:hidden w-10 h-1 rounded-full bg-[#ededed]/20 mb-3 mx-auto cursor-pointer"
          />

          {/* Row 1: Summary + Controls */}
          <div className="w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#4cc38a] shrink-0" />
              <span className="text-[13px] font-medium text-[#ededed] truncate tabular-nums">
                {activeTab === 'local'
                  ? `${displayLocalCount} roles within ${radiusKm} km`
                  : activeTab === 'remote'
                  ? `${displayRemoteCount} remote roles`
                  : `${displayNewsCount} hiring news items`}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {snapState === 'peek' ? (
                <button
                  onClick={() => setSnapState('half')}
                  className="p-1.5 rounded-md bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] border border-[#ededed]/[0.08] transition-colors duration-150 ease-unslop cursor-pointer"
                  title="Expand job list"
                  aria-label="Expand job list"
                >
                  <ChevronUp className="w-4 h-4" strokeWidth={1.5} />
                </button>
              ) : (
                <>
                  <button
                    onClick={() => setSnapState(snapState === 'full' ? 'half' : 'full')}
                    className="hidden md:flex p-1.5 rounded-md bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] border border-[#ededed]/[0.08] transition-colors duration-150 ease-unslop cursor-pointer"
                    title={snapState === 'full' ? 'Default width' : 'Widen sidebar'}
                    aria-label={snapState === 'full' ? 'Default width' : 'Widen sidebar'}
                  >
                    {snapState === 'full'
                      ? <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                      : <ChevronRight className="w-4 h-4" strokeWidth={1.5} />}
                  </button>

                  <button
                    onClick={() => setSnapState(snapState === 'full' ? 'half' : 'full')}
                    className="md:hidden p-1.5 rounded-md bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] border border-[#ededed]/[0.08] transition-colors duration-150 ease-unslop cursor-pointer"
                    title={snapState === 'full' ? 'Collapse' : 'Expand'}
                    aria-label={snapState === 'full' ? 'Collapse' : 'Expand'}
                  >
                    {snapState === 'full'
                      ? <ChevronDown className="w-4 h-4" strokeWidth={1.5} />
                      : <ChevronUp className="w-4 h-4" strokeWidth={1.5} />}
                  </button>

                  <button
                    onClick={() => setSnapState('peek')}
                    className="p-1.5 rounded-md bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] border border-[#ededed]/[0.08] transition-colors duration-150 ease-unslop cursor-pointer"
                    title="Minimize"
                    aria-label="Minimize"
                  >
                    <Minimize2 className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </>
              )}

              <button
                onClick={handleHideCompletely}
                className="p-1.5 rounded-md bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] border border-[#ededed]/[0.08] transition-colors duration-150 ease-unslop cursor-pointer"
                title="Hide sidebar"
                aria-label="Hide sidebar"
              >
                <EyeOff className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Row 2: Segmented 3-Tab Switcher (Local | Remote | News) */}
          {snapState !== 'peek' && (
            <div className="w-full mt-3 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#141415] border border-[#ededed]/[0.08]">
              <button
                onClick={() => setActiveTab('local')}
                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer min-w-0 ${
                  activeTab === 'local'
                    ? 'bg-[#232325] text-[#ededed] border border-[#ededed]/[0.1]'
                    : 'text-[#85858b] hover:text-[#ededed] border border-transparent'
                }`}
              >
                <MapPin className="w-4 h-4 shrink-0 text-[#4cc38a]" strokeWidth={1.5} />
                <span className="truncate">{shortLandmark}</span>
                <span className="font-mono tabular-nums text-[11px] text-[#a1a1a6] shrink-0">
                  {displayLocalCount}
                </span>
              </button>

              <button
                onClick={() => setActiveTab('remote')}
                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer min-w-0 ${
                  activeTab === 'remote'
                    ? 'bg-[#232325] text-[#ededed] border border-[#ededed]/[0.1]'
                    : 'text-[#85858b] hover:text-[#ededed] border border-transparent'
                }`}
              >
                <Globe className="w-4 h-4 shrink-0 text-[#85858b]" strokeWidth={1.5} />
                <span className="truncate">Remote</span>
                <span className="font-mono tabular-nums text-[11px] text-[#a1a1a6] shrink-0">
                  {displayRemoteCount}
                </span>
              </button>

              <button
                onClick={() => setActiveTab('news')}
                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer min-w-0 ${
                  activeTab === 'news'
                    ? 'bg-[#232325] text-[#ededed] border border-[#ededed]/[0.1]'
                    : 'text-[#85858b] hover:text-[#ededed] border border-transparent'
                }`}
              >
                <Newspaper className="w-4 h-4 shrink-0 text-[#85858b]" strokeWidth={1.5} />
                <span className="truncate">News</span>
                <span className="font-mono tabular-nums text-[11px] text-[#a1a1a6] shrink-0">
                  {displayNewsCount}
                </span>
              </button>
            </div>
          )}

          {/* Active Company Filter chip when clicking a multi-role employer pin on map */}
          {snapState !== 'peek' && selectedCompanyFilter && activeTab !== 'news' && (
            <div className="w-full mt-2 flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#19191b] border border-[#4cc38a]/40 text-xs">
              <span className="text-[#ededed] truncate">
                Company filter: <span className="font-medium text-[#4cc38a]">{selectedCompanyFilter}</span>
              </span>
              <button
                onClick={onClearCompanyFilter}
                className="text-[#85858b] hover:text-[#ededed] flex items-center gap-1 cursor-pointer shrink-0 ml-2"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
                <span>Clear</span>
              </button>
            </div>
          )}
        </div>

        {/* Feed Body */}
        {snapState !== 'peek' && (
          <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-2 overscroll-contain bg-[#141415]">
            {activeTab === 'news' ? (
              isLoadingNews ? (
                <div className="p-6 text-center text-xs text-[#85858b]">
                  Fetching hiring news for {shortLandmark}
                </div>
              ) : newsArticles.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#85858b]">
                  No recent hiring news items returned for {shortLandmark}
                </div>
              ) : (
                newsArticles.map((article, idx) => (
                  <a
                    key={idx}
                    href={article.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="job-card-item block p-4 rounded-xl bg-[#19191b] hover:bg-[#232325] border border-[#ededed]/[0.08] transition-colors duration-150 ease-unslop"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[13px] font-medium text-[#ededed] leading-snug">
                        {article.title}
                      </h3>
                      <ExternalLink className="w-4 h-4 text-[#85858b] shrink-0 mt-0.5" strokeWidth={1.5} />
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs text-[#85858b] font-mono">
                      {article.source && <span className="text-[#4cc38a]">{article.source}</span>}
                      {article.source && article.pubDate && <span>·</span>}
                      {article.pubDate && <span className="truncate">{article.pubDate.slice(0, 16)}</span>}
                    </div>
                  </a>
                ))
              )
            ) : visibleJobs.length === 0 ? (
              <div className="p-6 text-center flex flex-col items-center justify-center">
                <Compass className="w-6 h-6 text-[#85858b] mb-3" strokeWidth={1.5} />
                <p className="text-sm font-medium text-[#ededed]">
                  {activeTab === 'local'
                    ? `No on-site or hybrid roles within ${radiusKm} km of ${shortLandmark}`
                    : 'No matching remote roles'}
                </p>
                <p className="text-xs text-[#85858b] mt-1 max-w-xs leading-relaxed">
                  {activeTab === 'local'
                    ? 'Expand the radius to 50 km, choose another landmark, or check region-compatible remote roles.'
                    : 'Enable Include remote in filters or clear your search query.'}
                </p>

                {activeTab === 'local' && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {radiusKm < 50 && onExpandRadius && (
                      <button
                        onClick={() => onExpandRadius(50000)}
                        className="px-3.5 py-2 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer"
                      >
                        Expand to 50 km
                      </button>
                    )}
                    {remoteJobs.length > 0 && (
                      <button
                        onClick={() => setActiveTab('remote')}
                        className="px-3.5 py-2 rounded-lg bg-[#19191b] hover:bg-[#232325] text-[#ededed] border border-[#ededed]/[0.08] text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer"
                      >
                        View {remoteJobs.length} remote
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              visibleJobs.map((job) => {
                const isSelected = selectedJob && selectedJob.id === job.id;
                const isScam = (job.scam_risk_score || 0) >= 50;

                return (
                  <div
                    key={job.id}
                    onClick={() => onSelectJob(job)}
                    className={`job-card-item p-4 rounded-xl border transition-colors duration-150 ease-unslop cursor-pointer ${
                      isSelected
                        ? 'bg-[#232325] border-[#4cc38a]/60'
                        : 'bg-[#19191b] hover:bg-[#232325] border-[#ededed]/[0.08]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-medium text-[#ededed] line-clamp-2 leading-snug">
                          {job.title}
                        </h3>
                        <div className="flex items-center gap-2 mt-1 text-[13px] text-[#a1a1a6]">
                          <Building2 className="w-4 h-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
                          <span className="truncate">{job.company}</span>
                          {job.experience_level && (
                            <>
                              <span className="text-[#85858b]">·</span>
                              <span className="text-xs text-[#85858b] shrink-0">{job.experience_level}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {job.salary_range && job.salary_range !== 'Official Career Portal' && (
                        <span className="text-xs font-mono tabular-nums text-[#ededed] shrink-0 max-w-[116px] truncate">
                          {job.salary_range}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#ededed]/[0.06] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#85858b]">
                      <span className="flex items-center gap-1.5 text-[#a1a1a6] min-w-0">
                        <MapPin className="w-4 h-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
                        <span className="truncate max-w-[170px]">{job.location_name}</span>
                      </span>

                      {job.commute ? (
                        <span className="flex items-center gap-2.5 font-mono tabular-nums text-[#a1a1a6]">
                          <span className="text-[#4cc38a]">{job.commute.distanceKm}</span>
                          <span className="flex items-center gap-1" title="Driving">
                            <Car className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                            <span>{job.commute.driving}</span>
                          </span>
                          <span className="flex items-center gap-1" title="Transit">
                            <Bus className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                            <span>{job.commute.transit}</span>
                          </span>
                        </span>
                      ) : (
                        <span className="font-mono text-[#a1a1a6]">Remote</span>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ScamBadge
                          score={job.scam_risk_score || 0}
                          isVerified={job.is_verified}
                          verifiedBadge={job.verified_badge}
                          compact={true}
                        />
                        {job.ats_source && (
                          <span className="text-xs font-mono text-[#85858b] truncate">
                            {job.ats_source.replace(' ATS', '').replace(' API', '')}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isScam && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onReportScam(job);
                            }}
                            className="text-xs text-[#e5484d] hover:text-[#ededed] flex items-center gap-1 px-2 py-1 rounded-md bg-[#232325] border border-[#e5484d]/30 cursor-pointer"
                          >
                            <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
                            <span>Report</span>
                          </button>
                        )}

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDetails(job);
                          }}
                          className="px-2.5 py-1 rounded-md bg-[#232325] hover:bg-[#2c2c2f] text-[#ededed] border border-[#ededed]/[0.08] text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer"
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </>
  );
}
