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
  /** 연속으로 틀린 횟수와 잠금 해제 시각. 입력 화면과 설정(변경·제거)이 함께 쓰고, 앱을 다시 켜도 남는다. */
  pinFailures: number;
  pinLockedUntil?: number;
  registerPinFailure: () => void;
  resetPinFailures: () => void;
};

export type { PinState, StoredPin };
