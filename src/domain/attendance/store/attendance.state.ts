import type { CapturedPhoto } from '@/shared/components/camera/FaceCamera.types';
import type { LivenessMode } from '@/utils/livenessMode';
import type { PunchKind, PunchOutcome } from '@/utils/punch';

interface RecentPunch {
  userUniqueId: string;
  username: string;
  kind: PunchKind;
  at: string;
}

interface LastPunch {
  kind: PunchKind;
  photo: CapturedPhoto;
  outcomes: PunchOutcome[];
  names: Record<string, string>;
  at: string;
}

type AttendanceState = {
  recentPunches: RecentPunch[];
  addRecentPunches: (items: RecentPunch[]) => void;
  clearRecentPunches: () => void;
  lastPunch?: LastPunch;
  setLastPunch: (lastPunch?: LastPunch) => void;
  livenessMode: LivenessMode;
  setLivenessMode: (mode: LivenessMode) => void;
};

export type { AttendanceState, RecentPunch, LastPunch };
