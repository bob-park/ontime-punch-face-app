import type { PinLength } from '@/utils/pin';

/** PIN 자체는 저장하지 않는다. salt 와 함께 해시한 값만 둔다. */
interface StoredPin {
  salt: string;
  hash: string;
  length: PinLength;
}

type PinState = {
  pin?: StoredPin;
  setPin: (pin?: StoredPin) => void;
  /** 얼굴 등록 탭이 PIN 으로 열려 있는지. 저장하지 않으므로 앱을 다시 켜면 잠긴다. */
  facesUnlocked: boolean;
  setFacesUnlocked: (unlocked: boolean) => void;
};

export type { PinState, StoredPin };
