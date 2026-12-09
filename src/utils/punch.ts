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
export type PunchOutcome =
  | { face: RecognizedFace; status: 'recorded' }
  | { face: RecognizedFace; status: 'unregistered' }
  | { face: RecognizedFace; status: 'failed'; reason: string };
export interface PunchApi {
  clockIn(req: { userUniqueId: string; workType: 'OFFICE' } & Coords): Promise<unknown>;
  clockOut(req: { userUniqueId: string; attendanceRecordId: string } & Coords): Promise<unknown>;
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
        if (kind === 'IN') {
          await api.clockIn({ userUniqueId, workType: 'OFFICE', ...coords });
        } else {
          const records = await api.getRecords({ userUniqueId, startDate: today, endDate: today });
          const attendanceRecordId = pickTodayRecordId(records, today);

          if (!attendanceRecordId) {
            return { face, status: 'failed', reason: NO_CLOCK_IN_TODAY };
          }

          await api.clockOut({ userUniqueId, attendanceRecordId, ...coords });
        }

        return { face, status: 'recorded' };
      } catch (error) {
        return { face, status: 'failed', reason: errorReason(error) };
      }
    }),
  );
}

export function soundFor(outcomes: PunchOutcome[]): 'success' | 'failure' {
  return outcomes.some((outcome) => outcome.status === 'recorded') ? 'success' : 'failure';
}
