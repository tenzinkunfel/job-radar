import React, { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';

// Controller to programmatically pan/fly map when user coordinates change
function MapController({ center, zoom, selectedJob }) {
  const map = useMap();

  useEffect(() => {
    if (selectedJob) {
      map.flyTo([selectedJob.latitude, selectedJob.longitude], Math.max(map.getZoom(), 15), {
        duration: 1.2,
        easeLinearity: 0.25
      });
    } else if (center) {
      map.flyTo([center.lat, center.lon], zoom || 14, {
        duration: 1.2,
        easeLinearity: 0.25
      });
    }
  }, [center, zoom, selectedJob, map]);

  return null;
}

// Controller to handle user clicks directly on the map to set a new radar center point
function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click: (e) => {
      if (onMapClick) {
        onMapClick(e.latlng.lat, e.latlng.lng);
      }
    }
  });
  return null;
}

/**
 * Creates custom HTML divIcon for job markers
 */
function createJobMarkerIcon(job, isSelected) {
  const isScam = (job.scam_risk_score || 0) >= 50;
  const isCaution = (job.scam_risk_score || 0) >= 20 && (job.scam_risk_score || 0) < 50;

  // Extract short salary label for the pin
  let salaryLabel = job.salary_range || 'Apply';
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
 * Custom User GPS Marker Icon
 */
const userGpsIcon = L.divIcon({
  className: 'radar-custom-marker',
  html: `<div class="user-gps-pulse"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10]
});

// Vector tile layer renderer for OpenFreeMap (Zero watermarks, Zero API keys)
function VectorTileLayer({ styleUrl, attribution }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    
    let glLayer = null;
    try {
      if (L.maplibreGL) {
        glLayer = L.maplibreGL({
          style: styleUrl,
          attribution: attribution || '&copy; <a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        });
        glLayer.addTo(map);
      }
    } catch (e) {
      console.warn('MapLibre GL layer initialization error, falling back:', e);
    }

    return () => {
      if (glLayer && map) {
        try {
          map.removeLayer(glLayer);
        } catch (e) {}
      }
    };
  }, [map, styleUrl, attribution]);

  return null;
}

const TILE_STYLES = {
  'ofm-positron': {
    name: 'OpenFreeMap Positron',
    type: 'vector',
    url: 'https://tiles.openfreemap.org/styles/positron',
    attribution: '&copy; <a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  },
  'ofm-liberty': {
    name: 'OpenFreeMap Liberty',
    type: 'vector',
    url: 'https://tiles.openfreemap.org/styles/liberty',
    attribution: '&copy; <a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  },
  'voyager': {
    name: 'CartoDB Voyager',
    type: 'raster',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
  },
  'osm': {
    name: 'OpenStreetMap Standard',
    type: 'raster',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors'
  },
  'dark': {
    name: 'Dark Matter',
    type: 'raster',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
  }
};

export default function MapView({
  userLocation,
  jobs = [],
  selectedJob,
  onSelectJob,
  radiusMeters = 25000,
  onMapCenterChange
}) {
  const [activeTileStyle, setActiveTileStyle] = React.useState('ofm-positron');
  const defaultPosition = useMemo(() => [userLocation.lat, userLocation.lon], [userLocation.lat, userLocation.lon]);
  const currentStyle = TILE_STYLES[activeTileStyle] || TILE_STYLES['ofm-positron'];

  return (
    <div className="absolute inset-0 w-full h-full z-0">
      <MapContainer
        center={defaultPosition}
        zoom={14}
        scrollWheelZoom={true}
        zoomControl={false}
        className="w-full h-full"
      >
        {/* OpenFreeMap Vector Layer or Fallback Raster Layer */}
        {currentStyle.type === 'vector' ? (
          <VectorTileLayer
            key={activeTileStyle}
            styleUrl={currentStyle.url}
            attribution={currentStyle.attribution}
          />
        ) : (
          <TileLayer
            key={activeTileStyle}
            url={currentStyle.url}
            subdomains="abcd"
            maxZoom={19}
            attribution={currentStyle.attribution}
          />
        )}

        {/* Map Programmatic Controller */}
        <MapController center={userLocation} zoom={14} selectedJob={selectedJob} />
        <MapClickHandler onMapClick={onMapCenterChange} />

        {/* Radar Radius Circle Boundary */}
        <Circle
          center={[userLocation.lat, userLocation.lon]}
          radius={radiusMeters}
          pathOptions={{
            color: '#10b981',
            fillColor: '#10b981',
            fillOpacity: 0.05,
            weight: 1.5,
            dashArray: '6, 6'
          }}
        />

        {/* User GPS Center Blip */}
        <Marker position={[userLocation.lat, userLocation.lon]} icon={userGpsIcon} />

        {/* Job Marker Pills */}
        {jobs.map((job) => {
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

      {/* Map Style Selector Pill (Top Right) */}
      <div className="absolute top-20 right-4 z-20 pointer-events-auto flex flex-col items-end">
        <div className="flex items-center gap-1 p-1 rounded-2xl glass-panel shadow-glass text-xs">
          {Object.entries(TILE_STYLES).map(([key, style]) => (
            <button
              key={key}
              onClick={() => setActiveTileStyle(key)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all ${
                activeTileStyle === key
                  ? 'bg-emerald-500 text-slate-950 shadow-md scale-105'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {style.name.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
