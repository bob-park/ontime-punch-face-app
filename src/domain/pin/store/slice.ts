import { BoundState } from '@/shared/store/rootStore';

import { SlicePattern } from 'zustand';

import { PinState } from './pin.state';

const createPinSlice: SlicePattern<PinState, BoundState> = (set) => ({
  setPin: (pin) => set(() => ({ pin, facesUnlocked: false }), false, { type: 'pin/setPin' }),
  facesUnlocked: false,
  setFacesUnlocked: (facesUnlocked) => set(() => ({ facesUnlocked }), false, { type: 'pin/setFacesUnlocked' }),
});

export default createPinSlice;
