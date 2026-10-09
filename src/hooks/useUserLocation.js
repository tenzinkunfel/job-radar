import { useState, useEffect, useCallback } from 'react';

const DEFAULT_COORDS = { lat: 12.9352, lon: 77.6245 }; // Bengaluru tech hub fallback

export function useUserLocation() {
  const [coords, setCoords] = useState(DEFAULT_COORDS);
  const [accuracy, setAccuracy] = useState(100);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState('default'); // 'gps' | 'ip' | 'default'
  const [cityName, setCityName] = useState('Current Location');
  const [error, setError] = useState(null);

  /**
   * Fallback: Fetch client IP coordinates from ipapi.co (Free, zero registration)
   */
  const fetchIpLocation = useCallback(async () => {
    try {
      const res = await fetch('https://ipapi.co/json/');
      if (!res.ok) throw new Error(`IP geolocation failed: ${res.status}`);
      const data = await res.json();

      if (data.latitude && data.longitude) {
        const newCoords = {
          lat: parseFloat(data.latitude),
          lon: parseFloat(data.longitude)
        };
        setCoords(newCoords);
        setAccuracy(1500); // Approximate city-level radius in meters
        setSource('ip');
        if (data.city) {
          setCityName(`${data.city}, ${data.country_name || ''}`);
        }
        setError(null);
        return newCoords;
      }
    } catch (err) {
      console.warn('IP geolocation fallback failed:', err.message);
      setSource('default');
    }
    return DEFAULT_COORDS;
  }, []);

  /**
   * Dual-strategy location: High accuracy GPS/Wi-Fi with instant IP fallback
   */
  const locateUser = useCallback(async (isHighAccuracy = true) => {
    setLoading(true);
    setError(null);

    if (!('geolocation' in navigator)) {
      console.warn('Navigator geolocation unavailable, switching to IP strategy');
      const ipResult = await fetchIpLocation();
      setLoading(false);
      return { coords: ipResult, source: 'ip', accuracy: 1500 };
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newCoords = {
            lat: position.coords.latitude,
            lon: position.coords.longitude
          };
          const acc = Math.round(position.coords.accuracy || 25);
          setCoords(newCoords);
          setAccuracy(acc);
          setSource('gps');
          setLoading(false);
          resolve({ coords: newCoords, source: 'gps', accuracy: acc });
        },
        async (err) => {
          console.warn('GPS signal unavailable/denied, smoothly falling back to IP geolocation:', err.message);
          const ipResult = await fetchIpLocation();
          setLoading(false);
          resolve({ coords: ipResult, source: 'ip', accuracy: 1500 });
        },
        {
          enableHighAccuracy: isHighAccuracy,
          timeout: 8000,
          maximumAge: 0
        }
      );
    });
  }, [fetchIpLocation]);

  // Initial load on page mount
  useEffect(() => {
    locateUser(true);
  }, [locateUser]);

  return {
    coords,
    accuracy,
    loading,
    source,
    cityName,
    locateUser,
    setCoords,
    setAccuracy,
    error
  };
}
