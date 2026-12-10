import { useEffect, useRef, useState } from 'react';

import * as Location from 'expo-location';

import { formatAddress } from '@/utils/address';
import type { Coords } from '@/utils/punch';
import withTimeout from '@/utils/withTimeout';

const CACHE_MAX_AGE_MS = 5 * 60 * 1_000;
// 실내에서 위치가 끝내 잡히지 않으면 촬영 화면이 "확인 중" 에서 멈춘다. 이 시간 뒤에는 최근 위치로 넘어간다
const POSITION_TIMEOUT_MS = 8_000;

type LocationStatus = 'loading' | 'ready' | 'denied' | 'unavailable';

export default function useCurrentLocation() {
  // ref
  const cacheRef = useRef<{ coords: Coords; at: number } | undefined>(undefined);

  // state
  const [coords, setCoords] = useState<Coords>();
  // undefined: 아직 모름, null: 주소 변환 실패
  const [address, setAddress] = useState<string | null>();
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
      // 변환이 실패해도 먼저 받아 둔 주소는 지우지 않는다
      .then(([place]) => setAddress((prev) => formatAddress(place) ?? prev ?? null))
      .catch(() => setAddress((prev) => prev ?? null));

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
