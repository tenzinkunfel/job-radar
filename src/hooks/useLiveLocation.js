import { useEffect } from 'react';

/**
 * Dedicated Location Manager Hook
 * Prompts for browser geolocation with high accuracy, with automatic IP fallback
 */
export function useLiveLocation(onLocationReady) {
  useEffect(() => {
    if (!navigator.geolocation) {
      console.error("Geolocation is not supported by this browser.");
      // Fallback to IP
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
        .catch(err => console.error("IP fallback failed:", err));
      return;
    }

    // Explicitly prompt the user for permission with high accuracy
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userLat = position.coords.latitude;
        const userLon = position.coords.longitude;
        const accuracy = position.coords.accuracy;
        console.log("Real GPS Coordinates Acquired:", userLat, userLon, `Accuracy: ${accuracy}m`);
        onLocationReady({
          lat: userLat,
          lon: userLon,
          accuracy: Math.round(accuracy),
          source: 'gps'
        });
      },
      (error) => {
        console.warn("Geolocation permission denied or timed out:", error.message);
        // If denied or timed out, fallback to IP location lookup:
        fetch('https://ipapi.co/json/')
          .then(res => res.json())
          .then(data => {
            if (data.latitude && data.longitude) {
              console.log("IP Fallback Location Acquired:", data.latitude, data.longitude, data.city);
              onLocationReady({
                lat: parseFloat(data.latitude),
                lon: parseFloat(data.longitude),
                accuracy: 5000,
                city: data.city,
                source: 'ip'
              });
            }
          })
          .catch(err => console.error("IP fallback failed:", err));
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  }, [onLocationReady]);
}
