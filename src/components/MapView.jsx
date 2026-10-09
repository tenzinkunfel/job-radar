import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Layers } from 'lucide-react';

const MAP_STYLES = {
  positron: {
    name: 'Positron',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd'
  },
  voyager: {
    name: 'Voyager',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd'
  },
  dark: {
    name: 'Dark Matter',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd'
  },
  osm: {
    name: 'Streets (OSM)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    subdomains: 'abc'
  }
};

// Map Resize Handler to prevent glitch & gray-screen unloaded tiles
function MapResizeHandler() {
  const map = useMap();
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);
    return () => clearTimeout(timer);
  }, [map]);
  return null;
}

// Fly-To Controller: Smoothly flies to new coordinates with { duration: 1.2 } at zoom 14
function FlyToController({ center, triggerId }) {
  const map = useMap();
  useEffect(() => {
    if (center && center.lat && center.lon) {
      map.flyTo([center.lat, center.lon], 14, { duration: 1.2 });
    }
  }, [center?.lat, center?.lon, triggerId, map]);
  return null;
}

// Controller to programmatically focus selected job
function JobFocusController({ selectedJob }) {
  const map = useMap();
  useEffect(() => {
    if (selectedJob && selectedJob.latitude && selectedJob.longitude) {
      map.flyTo([selectedJob.latitude, selectedJob.longitude], Math.max(map.getZoom(), 15), {
        animate: true,
        duration: 1.2,
        easeLinearity: 0.25
      });
    }
  }, [selectedJob, map]);
  return null;
}

// Map Events Handler to detect pan/drag completion (moveend) and canvas clicks
function MapEventsHandler({ onLocationChange }) {
  useMapEvents({
    moveend: (e) => {
      const center = e.target.getCenter();
      if (onLocationChange) {
        onLocationChange(center.lat, center.lng);
      }
    },
    click: (e) => {
      if (onLocationChange) {
        onLocationChange(e.latlng.lat, e.latlng.lng);
      }
    }
  });
  return null;
}

/**
 * Minor Spiral Jitter (0.001 deg offset) to prevent marker overlap & stacking
 * Distributes overlapping coordinates along a smooth sunflower golden angle spiral
 */
function applySpiralJitter(jobsList) {
  if (!Array.isArray(jobsList)) return [];
  const coordMap = new Map();
  return jobsList.map((job) => {
    const lat = Number(job.latitude || job.lat || 0);
    const lon = Number(job.longitude || job.lon || 0);
    if (!lat || !lon) return job;

    const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
    const count = coordMap.get(key) || 0;
    coordMap.set(key, count + 1);

    if (count === 0) return job;

    // Minor spiral offset (0.001 deg ~ 110m)
    const angle = count * 2.39996; // Golden angle in radians (~137.5 deg)
    const radius = 0.001 * Math.sqrt(count);
    const latOffset = Math.sin(angle) * radius;
    const lonOffset = (Math.cos(angle) * radius) / Math.cos((lat * Math.PI) / 180);

    return {
      ...job,
      latitude: lat + latOffset,
      longitude: lon + lonOffset
    };
  });
}

/**
 * Creates custom HTML divIcon for job markers
 */
function createJobMarkerIcon(job, isSelected) {
  const isScam = (job.scam_risk_score || 0) >= 50;
  const isCaution = (job.scam_risk_score || 0) >= 20 && (job.scam_risk_score || 0) < 50;

  let salaryLabel = job.salary_range || job.salary || 'Apply';
  if (salaryLabel.includes('-')) {
    salaryLabel = salaryLabel.split('-')[0].trim();
  }

  const badgeColor = isScam
    ? 'bg-rose-600 text-white border-rose-400 ring-rose-500/50'
    : isCaution
    ? 'bg-amber-500 text-slate-950 border-amber-300 ring-amber-500/50'
    : 'bg-slate-900 text-emerald-400 border-emerald-500/60 ring-emerald-500/30';

  const glowClass = isSelected
    ? 'ring-4 ring-emerald-400 scale-110 shadow-2xl z-50'
    : 'hover:scale-105 shadow-lg';

  const html = `
    <div class="marker-pill flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${badgeColor} ${glowClass} cursor-pointer select-none transition-all duration-200">
      <span class="w-2 h-2 rounded-full ${isScam ? 'bg-rose-300 animate-ping' : isCaution ? 'bg-amber-300' : 'bg-emerald-400'}"></span>
      <span class="max-w-[85px] truncate text-[11px] font-semibold">${job.company}</span>
      <span class="text-[10px] opacity-85 px-1 py-0.2 rounded bg-white/10">${salaryLabel}</span>
    </div>
  `;

  return L.divIcon({
    className: 'radar-custom-marker',
    html,
    iconSize: [120, 32],
    iconAnchor: [60, 16]
  });
}

/**
 * Custom User Location Pin Icon (Google Maps Style Blue Pulse + Draggable Indicator)
 */
export const userLocationIcon = L.divIcon({
  className: 'radar-custom-marker',
  html: `<div class="user-gps-pulse" title="Drag to manually calibrate your exact location"></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

export default function MapView({
  userLocation,
  accuracy,
  jobs = [],
  selectedJob,
  onSelectJob,
  radiusMeters = 25000,
  onMapCenterChange,
  onUserPinDragEnd,
  flyToTrigger
}) {
  const [mapStyleKey, setMapStyleKey] = useState('positron');
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const currentStyle = MAP_STYLES[mapStyleKey] || MAP_STYLES.positron;

  const userCoords = useMemo(() => [userLocation.lat, userLocation.lon], [userLocation.lat, userLocation.lon]);
  
  // Apply anti-overlap spiral jitter to job markers
  const jitteredJobs = useMemo(() => applySpiralJitter(jobs), [jobs]);

  const handleMarkerDragEnd = (e) => {
    const { lat, lng } = e.target.getLatLng();
    if (onUserPinDragEnd) {
      onUserPinDragEnd(lat, lng);
    } else if (onMapCenterChange) {
      onMapCenterChange(lat, lng);
    }
  };

  return (
    <div className="absolute inset-0 w-full h-full min-h-screen overflow-hidden z-0">
      <MapContainer
        center={userCoords}
        zoom={14}
        scrollWheelZoom={true}
        zoomControl={false}
        preferCanvas={true}
        wheelDebounceTime={40}
        wheelPxPerZoomLevel={120}
        zoomSnap={0.25}
        zoomDelta={0.5}
        zoomAnimation={true}
        markerZoomAnimation={true}
        className="w-full h-full min-h-screen overflow-hidden"
      >
        {/* Production CARTO / OSM TileLayer with keepBuffer=12 and updateWhenIdle=false */}
        <TileLayer
          key={mapStyleKey}
          url={currentStyle.url}
          attribution={currentStyle.attribution}
          subdomains={currentStyle.subdomains}
          maxZoom={19}
          minZoom={3}
          tileSize={256}
          keepBuffer={12}
          updateWhenIdle={false}
          updateWhenZooming={false}
        />

        {/* Map Invalidation Handler */}
        <MapResizeHandler />

        {/* Smooth FlyTo Controller */}
        <FlyToController center={userLocation} triggerId={flyToTrigger} />

        {/* Focus selected job */}
        <JobFocusController selectedJob={selectedJob} />

        {/* Real-time Map Movement Handler */}
        <MapEventsHandler onLocationChange={onMapCenterChange} />

        {/* Radar Search Radius Circle Boundary */}
        <Circle
          center={userCoords}
          radius={radiusMeters}
          pathOptions={{
            color: '#10b981',
            fillColor: '#10b981',
            fillOpacity: 0.04,
            weight: 1.5,
            dashArray: '6, 6'
          }}
        />

        {/* Precision Accuracy Boundary Circle */}
        <Circle
          center={userCoords}
          radius={accuracy || 150}
          pathOptions={{
            color: '#007AFF',
            fillColor: '#007AFF',
            fillOpacity: 0.12,
            weight: 1,
            stroke: true
          }}
        />

        {/* Draggable Blue User Location Marker (Exact Manual Calibration) */}
        <Marker
          position={userCoords}
          draggable={true}
          eventHandlers={{
            dragend: handleMarkerDragEnd
          }}
          icon={userLocationIcon}
        />

        {/* Job Marker Badges with Spiral Anti-Overlap Protection */}
        {jitteredJobs.map((job) => {
          const isSelected = selectedJob && selectedJob.id === job.id;
          const markerIcon = createJobMarkerIcon(job, isSelected);

          return (
            <Marker
              key={job.id}
              position={[job.latitude, job.longitude]}
              icon={markerIcon}
              eventHandlers={{
                click: () => onSelectJob(job)
              }}
            />
          );
        })}
      </MapContainer>

      {/* Floating Map Theme Style Switcher (Top Right) */}
      <div className="absolute top-20 right-4 z-20 pointer-events-auto flex flex-col items-end">
        <button
          onClick={() => setShowStyleMenu(!showStyleMenu)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-panel shadow-glass text-xs font-semibold text-slate-200 hover:text-white border border-white/10 hover:border-emerald-500/40 transition-all"
          title="Switch Map Style"
        >
          <Layers className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[11px]">{currentStyle.name}</span>
        </button>

        {showStyleMenu && (
          <div className="mt-2 p-1.5 rounded-2xl glass-panel shadow-glass-dark border border-white/15 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150">
            {Object.entries(MAP_STYLES).map(([key, style]) => (
              <button
                key={key}
                onClick={() => {
                  setMapStyleKey(key);
                  setShowStyleMenu(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-left text-xs font-medium transition-colors ${
                  mapStyleKey === key
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{style.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
