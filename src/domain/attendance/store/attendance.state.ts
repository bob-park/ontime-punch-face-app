import type { CapturedPhoto } from '@/shared/components/camera/FaceCamera.types';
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
  depthCheck: boolean;
  setDepthCheck: (enabled: boolean) => void;
};

export type { AttendanceState, RecentPunch, LastPunch };
