import { useEffect, useState, useCallback } from 'react';

/**
 * Dedicated Location Manager Hook
 * Tracks browser permission state ('prompt' | 'granted' | 'denied')
 * and provides reliable user-gesture trigger for native browser permission dialog
 */
export function useLiveLocation(onLocationReady) {
  const [permissionState, setPermissionState] = useState('prompt'); // 'prompt' | 'granted' | 'denied' | 'unsupported'

  // Check browser permission status
  useEffect(() => {
    if (!navigator.geolocation) {
      setPermissionState('unsupported');
      return;
    }

    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'geolocation' })
        .then((result) => {
          setPermissionState(result.state);
          result.onchange = () => {
            setPermissionState(result.state);
            if (result.state === 'granted') {
              requestGpsPosition();
            }
          };
        })
        .catch(() => {
          // Some browsers might not support query for geolocation
        });
    }
  }, []);

  const requestGpsPosition = useCallback(() => {
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userLat = position.coords.latitude;
        const userLon = position.coords.longitude;
        const accuracy = Math.round(position.coords.accuracy);
        console.log("📍 Real GPS Coordinates Acquired:", userLat, userLon, `Accuracy: ±${accuracy}m`);
        setPermissionState('granted');
        onLocationReady({
          lat: userLat,
          lon: userLon,
          accuracy,
          source: 'gps'
        });
      },
      (error) => {
        console.warn("Geolocation prompt response:", error.code, error.message);
        if (error.code === 1) {
          // PERMISSION_DENIED
          setPermissionState('denied');
        }
        // Fallback to IP lookup
        fetch('https://ipapi.co/json/')
          .then(res => res.json())
          .then(data => {
            if (data.latitude && data.longitude) {
              onLocationReady({
                lat: parseFloat(data.latitude),
                lon: parseFloat(data.longitude),
                accuracy: 5000,
                city: data.city,
                source: 'ip'
              });
            }
          })
          .catch(e => console.error("IP fallback failed:", e));
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  }, [onLocationReady]);

  // Initial attempt on mount
  useEffect(() => {
    requestGpsPosition();
  }, [requestGpsPosition]);

  return {
    permissionState,
    requestGpsPosition
  };
}

