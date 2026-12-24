import AsyncStorage from '@react-native-async-storage/async-storage';

import { AttendanceState, RecentPunch } from '@/domain/attendance/store/attendance.state';
import createAttendanceSlice from '@/domain/attendance/store/slice';
import { PinState, StoredPin } from '@/domain/pin/store/pin.state';
import createPinSlice from '@/domain/pin/store/slice';
import createThemeSlice from '@/domain/theme/store/slice';
import { ThemeState } from '@/domain/theme/store/theme.state';
import createUserSlice from '@/domain/users/store/slice';
import { UserState } from '@/domain/users/store/users.state';
import { UserInfo } from '@/shared/providers/auth/AuthProvider';
import { ThemePreference } from '@/shared/providers/theme/ThemeProvider';
import { LivenessMode, migrateLivenessMode } from '@/utils/livenessMode';

import { create } from 'zustand';
import { createJSONStorage, devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

export const useStore = create<BoundState>()(
  devtools(
    persist(
      immer((...a) => ({
        ...createUserSlice(...a),
        ...createThemeSlice(...a),
        ...createAttendanceSlice(...a),
        ...createPinSlice(...a),
      })),
      {
        name: 'ontime-punch-face-app',
        storage: createJSONStorage(() => AsyncStorage),
        // 버전 0 은 depthCheck(켜짐/꺼짐)만 있었다
        version: 1,
        migrate: migrateLivenessMode,
        partialize: (
          state,
        ): {
          userinfo?: UserInfo;
          themePreference?: ThemePreference;
          keepAwake: boolean;
          recentPunches: RecentPunch[];
          livenessMode: LivenessMode;
          pin?: StoredPin;
          pinFailures: number;
          pinLockedUntil?: number;
        } => ({
          userinfo: state.userinfo,
          themePreference: state.themePreference,
          keepAwake: state.keepAwake,
          recentPunches: state.recentPunches,
          livenessMode: state.livenessMode,
          // shortcut: PIN 해시를 AsyncStorage 에 둔다(기기 저장소를 직접 읽을 수 있는 사람은 막지 못한다), 그 위협까지 막아야 하면 SecureStore 로 옮긴다
          pin: state.pin,
          pinFailures: state.pinFailures,
          pinLockedUntil: state.pinLockedUntil,
        }),
      },
    ),
    { name: 'ontime-punch-face-app', enabled: process.env.NODE_ENV !== 'production' },
  ),
);

export type BoundState = UserState & ThemeState & AttendanceState & PinState;
