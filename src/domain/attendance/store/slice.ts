import { BoundState } from '@/shared/store/rootStore';

import { SlicePattern } from 'zustand';

import { AttendanceState } from './attendance.state';

const MAX_RECENT_PUNCHES = 20;

const createAttendanceSlice: SlicePattern<AttendanceState, BoundState> = (set) => ({
  recentPunches: [],
  addRecentPunches: (items) =>
    set((state) => ({ recentPunches: [...items, ...state.recentPunches].slice(0, MAX_RECENT_PUNCHES) }), false, {
      type: 'attendance/addRecentPunches',
    }),
  clearRecentPunches: () => set(() => ({ recentPunches: [] }), false, { type: 'attendance/clearRecentPunches' }),
  setLastPunch: (lastPunch) => set(() => ({ lastPunch }), false, { type: 'attendance/setLastPunch' }),
  livenessMode: 'challenge',
  setLivenessMode: (mode) => set(() => ({ livenessMode: mode }), false, { type: 'attendance/setLivenessMode' }),
});

export default createAttendanceSlice;
