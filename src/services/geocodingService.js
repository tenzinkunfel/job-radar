import { INITIAL_HUBS } from '../data/demoJobs.js';

/**
 * Geocode user search query to (lat, lon) via OpenStreetMap Nominatim
 */
export async function searchAddress(query) {
  if (!query || !query.trim()) return null;

  // Check preset hubs first for instant zero-latency match
  const lower = query.toLowerCase().trim();
  const hubMatch = INITIAL_HUBS.find(h => 
    h.name.toLowerCase().includes(lower) || 
    h.country.toLowerCase().includes(lower) ||
    lower.includes(h.name.split(' ')[0].toLowerCase())
  );

  if (hubMatch) {
    return {
      lat: hubMatch.lat,
      lon: hubMatch.lon,
      displayName: hubMatch.name,
      zoom: hubMatch.zoom || 14
    };
  }

  try {
    const encoded = encodeURIComponent(query.trim());
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&limit=1`, {
      headers: {
        'Accept-Language': 'en',
        'User-Agent': 'JobRadarApp/1.0 (web-client)'
      }
    });

    if (!res.ok) throw new Error(`Geocoding failed with status ${res.status}`);
    const data = await res.json();

    if (data && data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lon: parseFloat(data[0].lon),
        displayName: data[0].display_name,
        zoom: 13
      };
    }
  } catch (err) {
    console.warn('Nominatim geocode query error:', err.message);
  }

  return null;
}

/**
 * Reverse geocode (lat, lon) to human readable location
 */
export async function reverseGeocode(lat, lon) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=14`, {
      headers: {
        'Accept-Language': 'en',
        'User-Agent': 'JobRadarApp/1.0 (web-client)'
      }
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.address) {
        const city = data.address.city || data.address.town || data.address.suburb || data.address.state_district || data.address.county || 'Current Location';
        const country = data.address.country || '';
        return `${city}${country ? ', ' + country : ''}`;
      }
    }
  } catch (err) {
    console.warn('Reverse geocode error:', err.message);
  }

  return `${lat.toFixed(3)}°, ${lon.toFixed(3)}°`;
}
