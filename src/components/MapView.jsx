import React, { useEffect, useMemo, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Layers } from 'lucide-react';

const MAP_STYLES = {
  osm: {
    name: 'Standard',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    subdomains: 'abc',
    maxZoom: 19
  },
  canvas: {
    name: 'Minimal light',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, HERE, Garmin, USGS',
    subdomains: '',
    maxZoom: 16
  },
  streets: {
    name: 'Streets',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, HERE, Garmin, FAO, NOAA',
    subdomains: '',
    maxZoom: 18
  },
  satellite: {
    name: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, Maxar, Earthstar Geographics',
    subdomains: '',
    maxZoom: 18
  }
};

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

function FlyToLandmark({ coords, flyToTrigger }) {
  const map = useMap();
  const prevTriggerRef = useRef(flyToTrigger);
  const prevCoordsRef = useRef({ lat: coords?.lat, lon: coords?.lon });

  useEffect(() => {
    if (!coords?.lat || !coords?.lon) return;
    const coordsChanged =
      prevCoordsRef.current.lat !== coords.lat || prevCoordsRef.current.lon !== coords.lon;
    const triggerChanged = prevTriggerRef.current !== flyToTrigger;

    if (coordsChanged || triggerChanged) {
      prevCoordsRef.current = { lat: coords.lat, lon: coords.lon };
      prevTriggerRef.current = flyToTrigger;
      map.flyTo([coords.lat, coords.lon], Math.max(map.getZoom(), 13), { duration: 1.1 });
      map.invalidateSize();
    }
  }, [coords?.lat, coords?.lon, flyToTrigger, map]);
  return null;
}

function RadiusZoomController({ center, radiusMeters }) {
  const map = useMap();
  const prevRadiusRef = useRef(radiusMeters);
  const isFirstMount = useRef(true);

  useEffect(() => {
    if (!center || !center.lat || !center.lon || !radiusMeters) return;

    if (isFirstMount.current) {
      isFirstMount.current = false;
      prevRadiusRef.current = radiusMeters;
      return;
    }

    if (prevRadiusRef.current !== radiusMeters) {
      prevRadiusRef.current = radiusMeters;
      try {
        const latLngCenter = L.latLng(center.lat, center.lon);
        const bounds = latLngCenter.toBounds(radiusMeters * 2.3);
        const leftPad = typeof window !== 'undefined' && window.innerWidth >= 768 ? 400 : 40;
        map.flyToBounds(bounds, {
          duration: 0.9,
          easeLinearity: 0.25,
          paddingTopLeft: [leftPad, 140],
          paddingBottomRight: [40, 40],
          maxZoom: 16
        });
      } catch (err) {
        console.warn('Radius flyToBounds error:', err);
      }
    }
  }, [radiusMeters, center?.lat, center?.lon, map]);

  return null;
}

function JobFocusController({ selectedJob }) {
  const map = useMap();
  useEffect(() => {
    if (selectedJob && selectedJob.latitude && selectedJob.longitude) {
      map.flyTo([selectedJob.latitude, selectedJob.longitude], Math.max(map.getZoom(), 14), {
        animate: true,
        duration: 0.9,
        easeLinearity: 0.25
      });
    }
  }, [selectedJob, map]);
  return null;
}

function MapEventsHandler({ onLocationChange }) {
  useMapEvents({
    moveend: (e) => {
      const center = e.target.getCenter();
      if (onLocationChange) {
        onLocationChange(center.lat, center.lng);
      }
    }
  });
  return null;
}

/**
 * Group jobs at the same company & office coordinate into a single clean employer pin
 * so 59 roles at one office never scatter duplicate pins across streets and lakes.
 */
function groupJobsForMapPins(jobsList) {
  if (!Array.isArray(jobsList)) return [];

  const companyClusters = new Map();
  for (const job of jobsList) {
    if (job.is_map_pinned === false || !job.latitude || !job.longitude) continue;
    const lat = Number(job.latitude);
    const lon = Number(job.longitude);
    const companyKey = (job.company || 'Employer').trim().toLowerCase();
    const key = `${companyKey}@${lat.toFixed(2)},${lon.toFixed(2)}`;

    if (!companyClusters.has(key)) {
      companyClusters.set(key, {
        key,
        company: job.company || 'Employer',
        lat,
        lon,
        jobs: [job]
      });
    } else {
      companyClusters.get(key).jobs.push(job);
    }
  }

  // Spread distinct companies that happen to share the exact same city center coordinate
  const coordBuckets = new Map();
  return Array.from(companyClusters.values()).map((cluster) => {
    const coordKey = `${cluster.lat.toFixed(3)},${cluster.lon.toFixed(3)}`;
    const idx = coordBuckets.get(coordKey) || 0;
    coordBuckets.set(coordKey, idx + 1);

    if (idx === 0) return cluster;

    const angle = idx * 2.39996;
    const radius = 0.0032 * Math.sqrt(idx);
    const latOffset = Math.sin(angle) * radius;
    const lonOffset = (Math.cos(angle) * radius) / Math.cos((cluster.lat * Math.PI) / 180);

    return {
      ...cluster,
      lat: cluster.lat + latOffset,
      lon: cluster.lon + lonOffset
    };
  });
}

function createClusterMarkerIcon(cluster, isSelected) {
  const count = cluster.jobs.length;
  const primaryJob = cluster.jobs[0];
  const maxRisk = Math.max(...cluster.jobs.map(j => j.scam_risk_score || 0));
  const isScam = maxRisk >= 50 && count === 1;
  const isCaution = maxRisk >= 20 && maxRisk < 50 && count === 1;

  const dotColor = isScam ? '#e5484d' : isCaution ? '#e5a00d' : '#4cc38a';
  const borderStyle = isSelected
    ? 'border-[#4cc38a] bg-[#232325]'
    : 'border-[#ededed]/15 bg-[#141415] hover:bg-[#19191b]';

  const meta = count > 1
    ? `${count} roles`
    : (primaryJob.title || primaryJob.ats_source || 'Role');

  const html = `
    <div class="marker-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${borderStyle} text-[#ededed] cursor-pointer select-none whitespace-nowrap">
      <span style="width:6px;height:6px;border-radius:9999px;background:${dotColor};flex-shrink:0;"></span>
      <span class="max-w-[96px] truncate text-xs font-medium">${cluster.company}</span>
      <span class="text-[11px] font-mono tabular-nums text-[#a1a1a6] max-w-[110px] truncate">${meta}</span>
    </div>
  `;

  return L.divIcon({
    className: 'radar-custom-marker',
    html,
    iconSize: null,
    iconAnchor: [0, 0]
  });
}

export const landmarkPinIcon = L.divIcon({
  className: 'radar-custom-marker',
  html: `<div class="landmark-anchor-pin" title="Selected landmark — drag to move"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10]
});

export default function MapView({
  userLocation,
  jobs = [],
  selectedJob,
  onSelectJob,
  onSelectCompany,
  radiusMeters = 25000,
  onMapCenterChange,
  onUserPinDragEnd,
  flyToTrigger = 0
}) {
  const [mapStyleKey, setMapStyleKey] = useState('osm');
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const currentStyle = MAP_STYLES[mapStyleKey] || MAP_STYLES.osm;

  const landmarkCoords = useMemo(() => [userLocation.lat, userLocation.lon], [userLocation.lat, userLocation.lon]);
  const clusters = useMemo(() => groupJobsForMapPins(jobs), [jobs]);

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
        center={landmarkCoords}
        zoom={12}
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
        <TileLayer
          key={mapStyleKey}
          url={currentStyle.url}
          attribution={currentStyle.attribution}
          subdomains={currentStyle.subdomains || 'abc'}
          maxZoom={currentStyle.maxZoom || 19}
          minZoom={3}
          tileSize={256}
          keepBuffer={12}
          updateWhenIdle={false}
          updateWhenZooming={false}
        />

        <MapResizeHandler />
        <FlyToLandmark coords={userLocation} flyToTrigger={flyToTrigger} />
        <RadiusZoomController center={userLocation} radiusMeters={radiusMeters} />
        <JobFocusController selectedJob={selectedJob} />
        <MapEventsHandler onLocationChange={onMapCenterChange} />

        {/* Signature radar perimeter */}
        <Circle
          center={landmarkCoords}
          radius={radiusMeters}
          pathOptions={{
            color: '#4cc38a',
            fillColor: '#4cc38a',
            fillOpacity: 0.04,
            weight: 1.5,
            dashArray: '6, 6'
          }}
        />

        <Marker
          position={landmarkCoords}
          draggable={true}
          eventHandlers={{
            dragend: handleMarkerDragEnd
          }}
          icon={landmarkPinIcon}
        />

        {clusters.map((cluster) => {
          const isSelected = selectedJob && cluster.jobs.some(j => j.id === selectedJob.id);
          const markerIcon = createClusterMarkerIcon(cluster, isSelected);

          return (
            <Marker
              key={cluster.key}
              position={[cluster.lat, cluster.lon]}
              icon={markerIcon}
              eventHandlers={{
                click: () => {
                  if (cluster.jobs.length === 1) {
                    onSelectJob(cluster.jobs[0]);
                  } else if (onSelectCompany) {
                    onSelectCompany(cluster.company, cluster.jobs[0]);
                  } else {
                    onSelectJob(cluster.jobs[0]);
                  }
                }
              }}
            />
          );
        })}
      </MapContainer>

      {/* Map style switcher */}
      <div className="absolute top-16 right-4 z-20 pointer-events-auto flex flex-col items-end">
        <button
          onClick={() => setShowStyleMenu(!showStyleMenu)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg panel-surface text-xs font-medium text-[#ededed] hover:bg-[#19191b] transition-colors duration-150 ease-unslop cursor-pointer"
          title="Map style"
        >
          <Layers className="w-4 h-4 text-[#a1a1a6]" strokeWidth={1.5} />
          <span>{currentStyle.name}</span>
        </button>

        {showStyleMenu && (
          <div className="mt-2 p-1.5 rounded-xl panel-surface-deep space-y-1 min-w-[140px]">
            {Object.entries(MAP_STYLES).map(([key, style]) => (
              <button
                key={key}
                onClick={() => {
                  setMapStyleKey(key);
                  setShowStyleMenu(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-left text-xs font-medium transition-colors duration-150 ease-unslop cursor-pointer ${
                  mapStyleKey === key
                    ? 'bg-[#232325] text-[#ededed]'
                    : 'text-[#a1a1a6] hover:bg-[#19191b] hover:text-[#ededed]'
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
