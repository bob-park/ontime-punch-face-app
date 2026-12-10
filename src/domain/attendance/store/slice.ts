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
  depthCheck: false,
  setDepthCheck: (enabled) => set(() => ({ depthCheck: enabled }), false, { type: 'attendance/setDepthCheck' }),
});

export default createAttendanceSlice;
