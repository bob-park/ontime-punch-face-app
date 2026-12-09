import type { Box } from './faceBox.ts';

export const UNREGISTERED = 'unregistered face';

export type PunchKind = 'IN' | 'OUT';
export interface Coords {
  latitude: number;
  longitude: number;
}
export interface RecognizedFace {
  userUniqueId: string;
  similarity?: number | null;
  box: Box;
}
export interface AttendanceRecord {
  id: string;
  workingDate: string;
}
/** 출퇴근 응답에서 쓰는 값. leaveWorkAt = 퇴근 예상 시간, clockOutTime = 실제 퇴근 시간(퇴근 응답에만 있다). */
export interface PunchTimes {
  leaveWorkAt?: string;
  clockOutTime?: string;
}
export type PunchOutcome =
  | ({ face: RecognizedFace; status: 'recorded' } & PunchTimes)
  | { face: RecognizedFace; status: 'unregistered' }
  | { face: RecognizedFace; status: 'failed'; reason: string };
export interface PunchApi {
  clockIn(req: { userUniqueId: string; workType: 'OFFICE' } & Coords): Promise<PunchTimes | void>;
  clockOut(req: { userUniqueId: string; attendanceRecordId: string } & Coords): Promise<PunchTimes | void>;
  getRecords(req: { userUniqueId: string; startDate: string; endDate: string }): Promise<AttendanceRecord[]>;
}

export const NO_CLOCK_IN_TODAY = 'NO_CLOCK_IN_TODAY';

export function pickTodayRecordId(records: AttendanceRecord[], today: string): string | undefined {
  return records.findLast((record) => record.workingDate === today)?.id;
}

export function errorReason(error: unknown): string {
  const e = error as { detail?: unknown; message?: unknown } | undefined;

  if (typeof e?.detail === 'string' && e.detail) return e.detail;
  if (typeof e?.message === 'string' && e.message) return e.message;

  return 'UNKNOWN';
}

/** faces 와 같은 순서로 결과를 돌려준다. 한 사람의 실패가 다른 사람을 막지 않으며 reject 하지 않는다. */
export function recordPunches(
  kind: PunchKind,
  faces: RecognizedFace[],
  coords: Coords,
  today: string,
  api: PunchApi,
): Promise<PunchOutcome[]> {
  return Promise.all(
    faces.map(async (face): Promise<PunchOutcome> => {
      const { userUniqueId } = face;

      if (userUniqueId === UNREGISTERED) {
        return { face, status: 'unregistered' };
      }

      try {
        let times: PunchTimes | void;

        if (kind === 'IN') {
          times = await api.clockIn({ userUniqueId, workType: 'OFFICE', ...coords });
        } else {
          const records = await api.getRecords({ userUniqueId, startDate: today, endDate: today });
          const attendanceRecordId = pickTodayRecordId(records, today);

          if (!attendanceRecordId) {
            return { face, status: 'failed', reason: NO_CLOCK_IN_TODAY };
          }

          times = await api.clockOut({ userUniqueId, attendanceRecordId, ...coords });
        }

        return {
          face,
          status: 'recorded',
          ...(times?.leaveWorkAt && { leaveWorkAt: times.leaveWorkAt }),
          ...(times?.clockOutTime && { clockOutTime: times.clockOutTime }),
        };
      } catch (error) {
        return { face, status: 'failed', reason: errorReason(error) };
      }
    }),
  );
}

/** 실제 퇴근 시간이 퇴근 예상 시간보다 몇 분 이른지(올림). 이르지 않거나 값이 없거나 읽을 수 없으면 0. */
export function earlyLeaveMinutes(outcome: PunchOutcome): number {
  if (outcome.status !== 'recorded' || !outcome.leaveWorkAt || !outcome.clockOutTime) {
    return 0;
  }

  const early = new Date(outcome.leaveWorkAt).getTime() - new Date(outcome.clockOutTime).getTime();

  return early > 0 ? Math.ceil(early / 60_000) : 0;
}

export function isEarlyLeave(outcome: PunchOutcome): boolean {
  return earlyLeaveMinutes(outcome) > 0;
}

export function soundFor(outcomes: PunchOutcome[]): 'success' | 'warning' | 'failure' {
  if (outcomes.some(isEarlyLeave)) return 'warning';

  return outcomes.some((outcome) => outcome.status === 'recorded') ? 'success' : 'failure';
}
