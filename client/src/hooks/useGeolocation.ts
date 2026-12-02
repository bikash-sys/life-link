import { useState, useCallback } from 'react';

export type GeolocationStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';

export interface UserCoordinates {
  latitude: number;
  longitude: number;
}

export function useGeolocation() {
  const [coords, setCoords] = useState<UserCoordinates | null>(null);
  const [status, setStatus] = useState<GeolocationStatus>(() =>
    typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'idle' : 'unavailable'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestLocation = useCallback((): Promise<UserCoordinates | null> => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('unavailable');
      setErrorMessage('Browser geolocation is unavailable. Use manual city filter instead.');
      return Promise.resolve(null);
    }

    // Do not repeatedly prompt if user already denied permission in this session
    if (status === 'denied') {
      return Promise.resolve(null);
    }

    setStatus('requesting');
    setErrorMessage(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next = {
            latitude: Math.round(pos.coords.latitude * 1e6) / 1e6,
            longitude: Math.round(pos.coords.longitude * 1e6) / 1e6,
          };
          setCoords(next);
          setStatus('granted');
          setErrorMessage(null);
          resolve(next);
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setStatus('denied');
            setErrorMessage(
              'Location permission denied. You can still search by city or view all matching hospitals.'
            );
          } else {
            setStatus('unavailable');
            setErrorMessage(
              'Unable to determine your location right now. You can search by city instead.'
            );
          }
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
    });
  }, [status]);

  const clearLocation = useCallback(() => {
    setCoords(null);
    if (status === 'granted') {
      setStatus('idle');
    }
  }, [status]);

  return {
    coords,
    status,
    errorMessage,
    requestLocation,
    clearLocation,
  };
}
