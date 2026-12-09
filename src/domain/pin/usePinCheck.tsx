import { useEffect, useState } from 'react';

import { matchesStoredPin } from '@/domain/pin/hashPin';
import { useStore } from '@/shared/store/rootStore';

/** 현재 PIN 확인과 연속 실패 잠금. 얼굴 등록 입력 화면과 설정(변경·제거)이 같은 횟수를 쓴다. */
export default function usePinCheck() {
  // state
  const [, setTick] = useState<number>(0);

  // store
  const pin = useStore((store) => store.pin);
  const pinLockedUntil = useStore((store) => store.pinLockedUntil);
  const registerPinFailure = useStore((store) => store.registerPinFailure);
  const resetPinFailures = useStore((store) => store.resetPinFailures);

  const lockedOut = !!pinLockedUntil && pinLockedUntil > Date.now();

  // useEffect
  useEffect(() => {
    if (!pinLockedUntil || pinLockedUntil <= Date.now()) {
      return;
    }

    // 잠금이 풀리는 시각에 다시 그려 입력을 연다
    const timeoutId = setTimeout(() => setTick((tick) => tick + 1), pinLockedUntil - Date.now());

    return () => clearTimeout(timeoutId);
  }, [pinLockedUntil]);

  // handle
  const handleCheck = async (entered: string) => {
    if (!pin || lockedOut) {
      return false;
    }

    const matched = await matchesStoredPin(entered, pin);

    matched ? resetPinFailures() : registerPinFailure();

    return matched;
  };

  return { lockedOut, check: handleCheck };
}
