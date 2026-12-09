import { useEffect, useState } from 'react';

import { View } from 'react-native';

import { matchesStoredPin } from '@/domain/pin/hashPin';
import PinPad from '@/shared/components/pin/PinPad';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import { useStore } from '@/shared/store/rootStore';

import { useTranslation } from 'react-i18next';

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

/** PIN 이 설정돼 있으면 맞게 입력할 때까지 children 대신 입력 화면을 보여 준다. */
export default function PinGate({ children }: Readonly<{ children: React.ReactNode }>) {
  // state
  const [failures, setFailures] = useState<number>(0);
  const [wrong, setWrong] = useState<boolean>(false);

  // store
  const pin = useStore((store) => store.pin);
  const facesUnlocked = useStore((store) => store.facesUnlocked);
  const setFacesUnlocked = useStore((store) => store.setFacesUnlocked);

  // hooks
  const { t } = useTranslation();

  const lockedOut = failures >= MAX_ATTEMPTS;

  // useEffect
  useEffect(() => {
    if (!lockedOut) {
      return;
    }

    // 4자리 PIN 을 손으로 다 눌러 보지 못하게, 연속으로 틀리면 잠깐 막는다
    const timeoutId = setTimeout(() => {
      setFailures(0);
      setWrong(false);
    }, LOCKOUT_MS);

    return () => clearTimeout(timeoutId);
  }, [lockedOut]);

  if (!pin || facesUnlocked) {
    return children;
  }

  // handle
  const handleComplete = async (entered: string) => {
    if (await matchesStoredPin(entered, pin)) {
      setFailures(0);
      setWrong(false);
      setFacesUnlocked(true);
      return;
    }

    setWrong(true);
    setFailures((prev) => prev + 1);
  };

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full" edges={['top', 'left', 'right']}>
      <View className="flex-1 items-center justify-center px-6 pb-28">
        <PinPad
          title={t('pin.enterTitle')}
          description={t('pin.enterDescription')}
          length={pin.length}
          disabled={lockedOut}
          error={lockedOut ? t('pin.lockedOut') : wrong ? t('pin.wrong') : undefined}
          onComplete={handleComplete}
        />
      </View>
    </SafeAreaView>
  );
}
