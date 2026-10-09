import React, { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

const CARTO_KEY = import.meta.env.VITE_CARTO_API_KEY || 'cb1_4f9y_1_217288460ae1d0b341b9d30b';

// Map Resize Handler to prevent glitch & gray-screen unloaded tiles
function MapResizeHandler() {
  const map = useMap();
  useEffect(() => {
    // Invalidate map size after DOM mount and transitions to prevent unloaded gray tiles
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);
    return () => clearTimeout(timer);
  }, [map]);
  return null;
}

// Leaflet Auto-Pan Component listening to user location updates
function FlyToUser({ coords }) {
  const map = useMap();
  useEffect(() => {
    if (coords && coords.lat && coords.lon) {
      map.flyTo([coords.lat, coords.lon], 14, { duration: 1.5 });
    }
  }, [coords, map]);
  return null;
}

// Controller to programmatically pan/fly map when selected job changes
function JobFocusController({ selectedJob }) {
  const map = useMap();

  useEffect(() => {
    if (selectedJob) {
      map.flyTo([selectedJob.latitude, selectedJob.longitude], Math.max(map.getZoom(), 15), {
        animate: true,
        duration: 1.2,
        easeLinearity: 0.25
      });
    }
  }, [selectedJob, map]);

  return null;
}

// Map Events Handler to detect pan/drag completion (moveend) and user clicks (just like Uber/Google Maps)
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
 * Creates custom HTML divIcon for job markers
 */
function createJobMarkerIcon(job, isSelected) {
  const isScam = (job.scam_risk_score || 0) >= 50;
  const isCaution = (job.scam_risk_score || 0) >= 20 && (job.scam_risk_score || 0) < 50;

  // Extract short salary label for the pin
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
 * Custom User GPS Marker Icon (Google Maps Style Blue Pulse)
 */
const userGpsIcon = L.divIcon({
  className: 'radar-custom-marker',
  html: `<div class="user-gps-pulse"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11]
});

export default function MapView({
  userLocation,
  accuracy,
  jobs = [],
  selectedJob,
  onSelectJob,
  radiusMeters = 25000,
  onMapCenterChange
}) {
  const defaultPosition = useMemo(() => [userLocation.lat, userLocation.lon], [userLocation.lat, userLocation.lon]);

  return (
    <div className="absolute inset-0 w-full h-full min-h-screen overflow-hidden z-0">
      <MapContainer
        center={defaultPosition}
        zoom={14}
        scrollWheelZoom={true}
        zoomControl={false}
        preferCanvas={true}
        zoomAnimation={true}
        markerZoomAnimation={true}
        wheelDebounceTime={80}
        className="w-full h-full min-h-screen overflow-hidden"
      >
        {/* Production CARTO Light Positron TileLayer */}
        <TileLayer
          url={`https://basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}.png?key=${CARTO_KEY}`}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          maxZoom={19}
          minZoom={3}
          tileSize={256}
          keepBuffer={8}
          updateWhenIdle={false}
          updateWhenZooming={false}
        />

        {/* Gray-Screen & Resize Invalidation Handler */}
        <MapResizeHandler />

        {/* Auto-Pan to User Coordinates on update */}
        <FlyToUser coords={userLocation} />

        {/* Focus selected job */}
        <JobFocusController selectedJob={selectedJob} />

        {/* Real-time Map Movement & Click Handler (Uber/Google Maps style) */}
        <MapEventsHandler onLocationChange={onMapCenterChange} />

        {/* Radar Radius Circle Boundary */}
        <Circle
          center={[userLocation.lat, userLocation.lon]}
          radius={radiusMeters}
          pathOptions={{
            color: '#10b981',
            fillColor: '#10b981',
            fillOpacity: 0.04,
            weight: 1.5,
            dashArray: '6, 6'
          }}
        />

        {/* Google Maps Precision Boundary Circle */}
        <Circle
          center={[userLocation.lat, userLocation.lon]}
          radius={accuracy || 200}
          pathOptions={{
            color: '#007AFF',
            fillColor: '#007AFF',
            fillOpacity: 0.15,
            weight: 1,
            stroke: true
          }}
        />

        {/* Live User GPS Marker (Draggable for pinpoint manual precision) */}
        <Marker
          position={[userLocation.lat, userLocation.lon]}
          icon={userGpsIcon}
          draggable={true}
          eventHandlers={{
            dragend: (e) => {
              const marker = e.target;
              const pos = marker.getLatLng();
              if (onMapCenterChange) {
                onMapCenterChange(pos.lat, pos.lng);
              }
            }
          }}
        />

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
    </div>
  );
}
