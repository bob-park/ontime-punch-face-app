import { useEffect, useRef, useState } from 'react';

import * as Location from 'expo-location';

import type { Coords } from '@/utils/punch';
import withTimeout from '@/utils/withTimeout';

const CACHE_MAX_AGE_MS = 5 * 60 * 1_000;
// 실내에서 위치가 끝내 잡히지 않으면 촬영 화면이 "확인 중" 에서 멈춘다. 이 시간 뒤에는 최근 위치로 넘어간다
const POSITION_TIMEOUT_MS = 8_000;

type LocationStatus = 'loading' | 'ready' | 'denied' | 'unavailable';

function toAddress(place?: Location.LocationGeocodedAddress) {
  if (!place) {
    return undefined;
  }

  const road = [place.street, place.streetNumber].filter(Boolean).join(' ') || place.name;
  const parts = [place.region, place.city, place.district, road].filter(Boolean);

  // 시/도 이름과 시 이름이 같은 지역(서울 등)의 중복 제거
  return [...new Set(parts)].join(' ') || undefined;
}

export default function useCurrentLocation() {
  // ref
  const cacheRef = useRef<{ coords: Coords; at: number } | undefined>(undefined);

  // state
  const [coords, setCoords] = useState<Coords>();
  const [address, setAddress] = useState<string>();
  const [status, setStatus] = useState<LocationStatus>('loading');

  // useEffect
  useEffect(() => {
    handleRefresh();
  }, []);

  // handle
  const handleStore = (position: Location.LocationObject) => {
    const next = { latitude: position.coords.latitude, longitude: position.coords.longitude };

    cacheRef.current = { coords: next, at: Date.now() };
    setCoords(next);
    setStatus('ready');

    Location.reverseGeocodeAsync(next)
      .then(([place]) => setAddress(toAddress(place)))
      .catch(() => {});

    return next;
  };

  const handleRefresh = async (): Promise<Coords | undefined> => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();

      if (!granted) {
        setStatus('denied');
        return undefined;
      }

      if (!cacheRef.current) {
        const last = await Location.getLastKnownPositionAsync();
        last && handleStore(last);
      }

      return handleStore(
        await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          POSITION_TIMEOUT_MS,
        ),
      );
    } catch (err) {
      console.error(err);

      const cache = cacheRef.current;

      if (cache && Date.now() - cache.at <= CACHE_MAX_AGE_MS) {
        return cache.coords;
      }

      setStatus('unavailable');
      return undefined;
    }
  };

  return { coords, address, status, refresh: handleRefresh };
}
