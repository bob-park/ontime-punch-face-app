import { useEffect, useRef, useState } from 'react';

import { Modal, ScrollView, Text, TouchableOpacity } from 'react-native';

import { createStoredPin } from '@/domain/pin/hashPin';
import usePinCheck from '@/domain/pin/usePinCheck';
import PinPad from '@/shared/components/pin/PinPad';
import { useStore } from '@/shared/store/rootStore';
import { type PinLength, isValidPin } from '@/utils/pin';

import { useTranslation } from 'react-i18next';

export type PinSetupMode = 'set' | 'change' | 'remove';

type PinSetupModalProps = { onClose: () => void } & (
  | { mode: PinSetupMode }
  // 확인만 한다. 맞았을 때 할 일이 없으면 띄울 이유가 없어 onVerified 는 꼭 받는다
  | { mode: 'verify'; onVerified: () => void }
);

type Step = 'current' | 'new' | 'confirm';

/** PIN 등록(새 PIN → 확인), 변경(현재 PIN → 새 PIN → 확인), 제거(현재 PIN), 확인(현재 PIN, 맞으면 onVerified). */
export default function PinSetupModal(props: Readonly<PinSetupModalProps>) {
  const { mode, onClose } = props;

  // ref
  // PIN 을 확인·해시하는 사이에 취소로 닫혔으면 결과를 반영하지 않는다
  const mountedRef = useRef<boolean>(true);

  // state
  const [step, setStep] = useState<Step>(mode === 'set' ? 'new' : 'current');
  const [length, setLength] = useState<PinLength>(4);
  const [firstEntry, setFirstEntry] = useState<string>('');
  const [error, setError] = useState<string>();

  // store
  const pin = useStore((store) => store.pin);
  const setPin = useStore((store) => store.setPin);

  // hooks
  const { t } = useTranslation();
  const { lockedOut, check } = usePinCheck();

  // useEffect
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // handle
  const handleComplete = async (entered: string) => {
    setError(undefined);

    if (step === 'current') {
      const matched = await check(entered);

      if (!mountedRef.current) {
        return;
      }

      if (!matched) {
        setError(t('pin.wrong'));
        return;
      }

      if (props.mode === 'verify') {
        props.onVerified();
        onClose();
        return;
      }

      if (mode === 'remove') {
        setPin(undefined);
        onClose();
        return;
      }

      setStep('new');
      return;
    }

    if (step === 'new') {
      setFirstEntry(entered);
      setStep('confirm');
      return;
    }

    if (entered !== firstEntry || !isValidPin(entered)) {
      setError(t('pin.mismatch'));
      setStep('new');
      return;
    }

    const stored = await createStoredPin(entered);

    if (!mountedRef.current) {
      return;
    }

    setPin(stored);
    onClose();
  };

  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
    >
      <ScrollView
        className="bg-black/50"
        contentContainerClassName="grow items-center justify-center gap-3 p-6"
        alwaysBounceVertical={false}
      >
        <PinPad
          key={step}
          title={t(step === 'current' ? 'pin.currentTitle' : step === 'new' ? 'pin.newTitle' : 'pin.confirmTitle')}
          length={step === 'current' && pin ? pin.length : length}
          onLengthChange={step === 'new' ? setLength : undefined}
          reserveLengthRow
          disabled={step === 'current' && lockedOut}
          error={step === 'current' && lockedOut ? t('pin.lockedOut') : error}
          onComplete={handleComplete}
        />
        <TouchableOpacity
          className="bg-surface dark:bg-surface-dark rounded-element min-h-11 justify-center px-6"
          accessibilityRole="button"
          onPress={onClose}
        >
          <Text className="text-content dark:text-content-dark text-base font-semibold">{t('common.cancel')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </Modal>
  );
}
