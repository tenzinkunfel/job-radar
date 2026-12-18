import { ALL_PRESET_LANDMARKS } from '../data/demoJobs.js';
import { calculateDistanceMeters } from './jobService.js';

const nearbyCache = new Map();

const NOISE_TITLE_RE = /\b(raid|massacre|conference|constituency|election|inscriptions|hero stones|cemetery|battle of|murder|death of|sanatorium|execution|trial of|riot)\b/i;
const TRANSIT_RE = /\b(station|metro|transit|terminal|railway|airport|junction|hub)\b/i;
const TECH_DISTRICT_RE = /\b(tech|cyber|it park|business|financial|tower|center|centre|plaza|square|district|mall|campus|university|college|institute|park)\b/i;

function classifyLandmark(title = '') {
  if (TRANSIT_RE.test(title)) return { category: 'Station', priority: 3 };
  if (TECH_DISTRICT_RE.test(title)) return { category: 'Landmark', priority: 2 };
  return { category: 'Area', priority: 1 };
}

function makeShortName(name = '') {
  const cleaned = name
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\b(metro station|railway station|high-speed railway station)\b/gi, 'Metro')
    .trim();
  return cleaned.length > 24 ? `${cleaned.slice(0, 22).trim()}…` : cleaned;
}

/**
 * Dynamically pull real surrounding landmarks near ANY (lat, lon) worldwide.
 * Combines curated landmarks within 35 km with live Wikipedia Geosearch POIs,
 * sorted by relevance (stations/tech hubs/landmarks) and distance.
 */
export async function fetchSurroundingLandmarks(lat, lon, currentName = '') {
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const excludeLower = (currentName || '').split(',')[0].trim().toLowerCase();

  if (nearbyCache.has(cacheKey)) {
    return nearbyCache.get(cacheKey).filter(
      (item) => !excludeLower || !item.name.toLowerCase().includes(excludeLower)
    );
  }

  // 1. Curated preset landmarks within 35 km of the active coordinate
  const nearbyPresets = ALL_PRESET_LANDMARKS
    .map((hub) => {
      const distMeters = calculateDistanceMeters(lat, lon, hub.lat, hub.lon);
      return {
        name: hub.name,
        shortName: hub.shortName || makeShortName(hub.name),
        lat: hub.lat,
        lon: hub.lon,
        category: hub.category || 'Landmark',
        distanceMeters: distMeters,
        distanceLabel: distMeters < 1000 ? `${distMeters} m` : `${(distMeters / 1000).toFixed(1)} km`,
        priority: 4
      };
    })
    .filter((item) => item.distanceMeters <= 35000);

  // 2. Live Wikipedia Geosearch for surrounding landmarks, stations, parks & districts (within 10 km)
  let wikiLandmarks = [];
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lon}&gsradius=10000&gslimit=35&format=json&origin=*`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      const raw = data?.query?.geosearch || [];
      wikiLandmarks = raw
        .filter((item) => item?.title && !NOISE_TITLE_RE.test(item.title))
        .map((item) => {
          const { category, priority } = classifyLandmark(item.title);
          const distMeters = Math.round(item.dist || 0);
          return {
            name: item.title,
            shortName: makeShortName(item.title),
            lat: item.lat,
            lon: item.lon,
            category,
            distanceMeters: distMeters,
            distanceLabel: distMeters < 1000 ? `${distMeters} m` : `${(distMeters / 1000).toFixed(1)} km`,
            priority
          };
        });
    }
  } catch (err) {
    console.warn('Surrounding landmarks fetch error:', err.message);
  }

  // Merge, deduplicate close/duplicate names, and rank by landmark quality + proximity
  const combined = [...nearbyPresets];
  for (const w of wikiLandmarks) {
    const duplicate = combined.some(
      (c) =>
        c.name.toLowerCase() === w.name.toLowerCase() ||
        (Math.abs(c.lat - w.lat) < 0.0015 && Math.abs(c.lon - w.lon) < 0.0015)
    );
    if (!duplicate) combined.push(w);
  }

  combined.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.distanceMeters - b.distanceMeters;
  });

  const finalResults = combined.slice(0, 12);
  nearbyCache.set(cacheKey, finalResults);

  return finalResults.filter(
    (item) => !excludeLower || !item.name.toLowerCase().includes(excludeLower)
  );
}

/**
 * Search landmarks, metro stations, tech parks, neighborhoods, and cities.
 * Combines instant local preset landmark matches with live OpenStreetMap Photon API
 * and falls back to Nominatim if needed.
 */
export async function searchLandmarksAutocomplete(query) {
  if (!query || query.trim().length < 2) return [];

  const q = query.trim();
  const lower = q.toLowerCase();

  // 1. Instant preset landmark matches
  const presetMatches = ALL_PRESET_LANDMARKS.filter(
    (item) =>
      item.name.toLowerCase().includes(lower) ||
      (item.shortName && item.shortName.toLowerCase().includes(lower)) ||
      (item.country && item.country.toLowerCase().includes(lower))
  )
    .slice(0, 3)
    .map((item) => ({
      name: item.name,
      displayName: `${item.category || 'Landmark'}${item.country ? ` • ${item.country}` : ' • Bengaluru'}`,
      lat: item.lat,
      lon: item.lon,
      type: item.category || 'Landmark',
      isPreset: true
    }));

  // 2. Live Photon OSM landmark search (CORS-enabled, fast for POIs/stations/tech parks)
  let remoteMatches = [];
  try {
    const res = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=en`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.features)) {
        remoteMatches = data.features
          .filter((f) => f.geometry?.coordinates?.length >= 2)
          .map((f) => {
            const props = f.properties || {};
            const [lon, lat] = f.geometry.coordinates;
            const title = props.name || props.street || props.city || q;
            const subtitleParts = [
              props.district || props.locality || props.suburb,
              props.city || props.county,
              props.state,
              props.country
            ].filter(Boolean);
            const uniqueSub = [...new Set(subtitleParts)].join(', ');
            return {
              name: title,
              displayName: uniqueSub || props.osm_value || 'Landmark',
              lat,
              lon,
              type: props.osm_value || props.type || 'Landmark'
            };
          });
      }
    }
  } catch (err) {
    console.warn('Photon landmark search error:', err.message);
  }

  // 3. Fallback to Nominatim if Photon returned nothing
  if (remoteMatches.length === 0) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&addressdetails=1&limit=5`,
        {
          headers: { 'Accept-Language': 'en' },
          signal: AbortSignal.timeout(5000)
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          remoteMatches = data.map((item) => ({
            displayName: item.display_name,
            name: item.name || item.display_name.split(',')[0],
            lat: parseFloat(item.lat),
            lon: parseFloat(item.lon),
            type: item.type || 'Landmark'
          }));
        }
      }
    } catch (err) {
      console.warn('Nominatim fallback search error:', err.message);
    }
  }

  // Merge and deduplicate near-identical coordinates
  const combined = [...presetMatches];
  for (const r of remoteMatches) {
    const exists = combined.some(
      (c) => Math.abs(c.lat - r.lat) < 0.002 && Math.abs(c.lon - r.lon) < 0.002
    );
    if (!exists) combined.push(r);
  }
  return combined.slice(0, 7);
}

// Keep alias for compatibility
export const searchAddressesAutocomplete = searchLandmarksAutocomplete;

/**
 * Reverse geocode (lat, lon) to human-readable landmark / neighborhood name
 */
export async function reverseGeocode(lat, lon) {
  try {
    const res = await fetch(
      `https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&lang=en`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (res.ok) {
      const data = await res.json();
      const props = data?.features?.[0]?.properties;
      if (props) {
        const area = props.name || props.district || props.locality || props.street || '';
        const city = props.city || props.county || props.state || '';
        if (area && city && area !== city) return `${area}, ${city}`;
        if (area) return area;
        if (city) return city;
      }
    }
  } catch (err) {
    console.warn('Reverse geocode error:', err.message);
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=14`,
      {
        headers: { 'Accept-Language': 'en' },
        signal: AbortSignal.timeout(4000)
      }
    );
    if (res.ok) {
      const data = await res.json();
      if (data && data.address) {
        const road = data.address.neighbourhood || data.address.suburb || data.address.road || '';
        const city = data.address.city || data.address.town || data.address.state_district || data.address.county || '';
        if (road && city) return `${road}, ${city}`;
        return city || road || `${lat.toFixed(3)}°, ${lon.toFixed(3)}°`;
      }
    }
  } catch {
    // Ignore
  }

  return `${lat.toFixed(3)}°, ${lon.toFixed(3)}°`;
}
