import { BoundState } from '@/shared/store/rootStore';
import { nextPinFailure } from '@/utils/pin';

import { SlicePattern } from 'zustand';

import { PinState } from './pin.state';

const createPinSlice: SlicePattern<PinState, BoundState> = (set) => ({
  setPin: (pin) =>
    set(() => ({ pin, facesUnlocked: false, pinFailures: 0, pinLockedUntil: undefined }), false, {
      type: 'pin/setPin',
    }),
  pinFailures: 0,
  registerPinFailure: () =>
    set(
      (state) => {
        const next = nextPinFailure(state.pinFailures, Date.now());

        return { pinFailures: next.failures, pinLockedUntil: next.lockedUntil ?? state.pinLockedUntil };
      },
      false,
      { type: 'pin/registerPinFailure' },
    ),
  resetPinFailures: () =>
    set(() => ({ pinFailures: 0, pinLockedUntil: undefined }), false, { type: 'pin/resetPinFailures' }),
  facesUnlocked: false,
  setFacesUnlocked: (facesUnlocked) => set(() => ({ facesUnlocked }), false, { type: 'pin/setFacesUnlocked' }),
});

export default createPinSlice;
