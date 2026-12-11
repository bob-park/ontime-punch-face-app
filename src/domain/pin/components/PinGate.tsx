import { useState } from 'react';

import { ScrollView } from 'react-native';

import usePinCheck from '@/domain/pin/usePinCheck';
import PinPad from '@/shared/components/pin/PinPad';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import useTabBarSpace from '@/shared/components/tabs/useTabBarSpace';
import { useStore } from '@/shared/store/rootStore';
import { isFacesLocked } from '@/utils/pin';

import { useTranslation } from 'react-i18next';

/** PIN 이 설정돼 있으면 맞게 입력할 때까지 children 대신 입력 화면을 보여 준다. */
export default function PinGate({ children }: Readonly<{ children: React.ReactNode }>) {
  // state
  const [wrong, setWrong] = useState<boolean>(false);

  // store
  const pin = useStore((store) => store.pin);
  const facesUnlocked = useStore((store) => store.facesUnlocked);
  const setFacesUnlocked = useStore((store) => store.setFacesUnlocked);

  // hooks
  const { t } = useTranslation();
  const tabBarSpace = useTabBarSpace();
  const { lockedOut, check } = usePinCheck();

  if (!pin || !isFacesLocked(true, facesUnlocked)) {
    return children;
  }

  // handle
  const handleComplete = async (entered: string) => {
    const matched = await check(entered);

    setWrong(!matched);
    matched && setFacesUnlocked(true);
  };

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full" edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerClassName="grow items-center justify-center px-6"
        contentContainerStyle={{ paddingBottom: tabBarSpace }}
        alwaysBounceVertical={false}
      >
        <PinPad
          title={t('pin.enterTitle')}
          description={t('pin.enterDescription')}
          length={pin.length}
          disabled={lockedOut}
          error={lockedOut ? t('pin.lockedOut') : wrong ? t('pin.wrong') : undefined}
          onComplete={handleComplete}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
