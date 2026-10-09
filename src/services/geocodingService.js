import { INITIAL_HUBS } from '../data/demoJobs.js';

/**
 * Live address search autocomplete via OpenStreetMap Nominatim
 */
export async function searchAddressesAutocomplete(query) {
  if (!query || query.trim().length < 2) return [];

  try {
    const encoded = encodeURIComponent(query.trim());
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&addressdetails=1&limit=5`, {
      headers: {
        'Accept-Language': 'en',
        'User-Agent': 'JobRadarApp/1.0 (web-client)'
      }
    });

    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data)) {
      return data.map(item => ({
        displayName: item.display_name,
        name: item.name || item.display_name.split(',')[0],
        city: item.address?.city || item.address?.town || item.address?.suburb || item.address?.state_district || item.display_name.split(',')[0],
        country: item.address?.country || '',
        lat: parseFloat(item.lat),
        lon: parseFloat(item.lon),
        type: item.type
      }));
    }
  } catch (err) {
    console.warn('Address autocomplete error:', err.message);
  }
  return [];
}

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
        const road = data.address.road || data.address.neighbourhood || data.address.suburb || '';
        const city = data.address.city || data.address.town || data.address.state_district || data.address.county || 'Current Area';
        const country = data.address.country || '';
        if (road) return `${road}, ${city}`;
        return `${city}${country ? ', ' + country : ''}`;
      }
    }
  } catch (err) {
    console.warn('Reverse geocode error:', err.message);
  }

  return `${lat.toFixed(3)}°, ${lon.toFixed(3)}°`;
}

/**
 * Get highly accurate real-time GPS location with IP-fallback
 */
export async function getAccurateLocation() {
  return new Promise((resolve) => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            lat: position.coords.latitude,
            lon: position.coords.longitude,
            accuracy: Math.round(position.coords.accuracy || 15),
            source: 'gps'
          });
        },
        async (error) => {
          console.warn('Browser GPS permission error or unavailable, trying accurate IP fallback:', error.message);
          // IP Geolocation fallback
          try {
            const res = await fetch('https://ipapi.co/json/');
            if (res.ok) {
              const data = await res.json();
              if (data.latitude && data.longitude) {
                resolve({
                  lat: parseFloat(data.latitude),
                  lon: parseFloat(data.longitude),
                  accuracy: 1000,
                  city: data.city,
                  region: data.region,
                  country: data.country_name,
                  source: 'ip'
                });
                return;
              }
            }
          } catch (e) {
            console.warn('IP fallback error:', e);
          }

          // Fallback to premier hub if all else fails
          resolve({
            lat: 12.9352,
            lon: 77.6245,
            accuracy: 50,
            city: 'Bengaluru',
            source: 'default'
          });
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );
    } else {
      resolve({
        lat: 12.9352,
        lon: 77.6245,
        accuracy: 50,
        city: 'Bengaluru',
        source: 'default'
      });
    }
  });
}
