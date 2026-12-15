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
  /** 출근하면 채워진다. 서버는 그날의 기록을 미리 만들어 두므로 기록이 있다고 출근한 것은 아니다. */
  clockInTime?: string | null;
  /** 퇴근하면 채워진다 */
  clockOutTime?: string | null;
}
/** 출퇴근 응답에서 쓰는 값. leaveWorkAt = 퇴근 예상 시간, clockOutTime = 실제 퇴근 시간(퇴근 응답에만 있다). */
export interface PunchTimes {
  leaveWorkAt?: string;
  clockOutTime?: string;
}
export type PunchOutcome =
  | ({ face: RecognizedFace; status: 'recorded' } & PunchTimes)
  | { face: RecognizedFace; status: 'unregistered' }
  /** 가장 큰 얼굴이 아니어서 기록하지 않은 사람 */
  | { face: RecognizedFace; status: 'skipped' }
  | { face: RecognizedFace; status: 'failed'; reason: string };
export interface PunchApi {
  clockIn(req: { userUniqueId: string; workType: 'OFFICE' } & Coords): Promise<PunchTimes | void>;
  clockOut(req: { userUniqueId: string; attendanceRecordId: string } & Coords): Promise<PunchTimes | void>;
  getRecords(req: { userUniqueId: string; startDate: string; endDate: string }): Promise<AttendanceRecord[]>;
}

export const NO_CLOCK_IN_TODAY = 'NO_CLOCK_IN_TODAY';
export const ALREADY_CLOCKED_OUT = 'ALREADY_CLOCKED_OUT';
export const ALREADY_CLOCKED_IN = 'ALREADY_CLOCKED_IN';

/** 오늘 출근이 찍힌 기록 중 마지막 것 */
export function pickTodayRecord(records: AttendanceRecord[], today: string): AttendanceRecord | undefined {
  return records.findLast((record) => record.workingDate === today && !!record.clockInTime);
}

export function pickTodayRecordId(records: AttendanceRecord[], today: string): string | undefined {
  return pickTodayRecord(records, today)?.id;
}

export function errorReason(error: unknown): string {
  const e = error as { detail?: unknown; message?: unknown } | undefined;

  if (typeof e?.detail === 'string' && e.detail) return e.detail;
  if (typeof e?.message === 'string' && e.message) return e.message;

  return 'UNKNOWN';
}

/**
 * faces 와 같은 순서로 결과를 돌려준다. reject 하지 않는다.
 * 위조 검사는 맨 앞 사람(가장 큰 얼굴, 같으면 앞의 것)만 하므로 그 한 명만 처리하고 나머지는 서버 호출 없이 skipped.
 */
export function recordPunches(
  kind: PunchKind,
  faces: RecognizedFace[],
  coords: Coords,
  today: string,
  api: PunchApi,
): Promise<PunchOutcome[]> {
  const area = ({ box }: RecognizedFace) => box.width * box.height;
  const largest = faces.reduce((max, f, i) => (area(f) > area(faces[max]) ? i : max), 0);

  return Promise.all(
    faces.map(async (face, index): Promise<PunchOutcome> => {
      const { userUniqueId } = face;

      if (index !== largest) {
        return { face, status: 'skipped' };
      }

      if (userUniqueId === UNREGISTERED) {
        return { face, status: 'unregistered' };
      }

      try {
        let times: PunchTimes | void;

        // 출근·퇴근 모두 오늘 기록을 먼저 본다
        const records = await api.getRecords({ userUniqueId, startDate: today, endDate: today });
        const record = pickTodayRecord(records, today);

        if (kind === 'IN') {
          // 이미 출근한 기록에 다시 출근을 보내지 않는다
          if (record) {
            return { face, status: 'failed', reason: ALREADY_CLOCKED_IN };
          }

          times = await api.clockIn({ userUniqueId, workType: 'OFFICE', ...coords });
        } else {
          if (!record) {
            return { face, status: 'failed', reason: NO_CLOCK_IN_TODAY };
          }

          // 이미 퇴근한 기록에 다시 퇴근을 보내지 않는다
          if (record.clockOutTime) {
            return { face, status: 'failed', reason: ALREADY_CLOCKED_OUT };
          }

          const attendanceRecordId = record.id;

          times = await api.clockOut({ userUniqueId, attendanceRecordId, ...coords });
        }

        return {
          face,
          status: 'recorded',
          ...(times?.leaveWorkAt && { leaveWorkAt: times.leaveWorkAt }),
          // 출근 응답의 퇴근 시각(다시 출근한 경우 등)은 담지 않는다. 조기 퇴근 판정은 퇴근에만 쓴다
          ...(kind === 'OUT' && times?.clockOutTime && { clockOutTime: times.clockOutTime }),
        };
      } catch (error) {
        return { face, status: 'failed', reason: errorReason(error) };
      }
    }),
  );
}

/** 서버 시각 문자열을 ms 로. 초 아래를 3자리로 잘라 마이크로초가 붙은 값도 어느 JS 엔진에서나 읽히게 한다. */
function toMillis(value: string): number {
  return new Date(value.replace(/(\.\d{3})\d+/, '$1')).getTime();
}

/** from 에서 to 까지 몇 분인지(내림). 0 이하이거나 어느 쪽이든 읽을 수 없으면 0. */
export function minutesBetween(from: string, to: string): number {
  const diff = toMillis(to) - toMillis(from);

  // 내림: 1분이 안 되는 차이는 0 으로 본다. 읽을 수 없는 값(NaN)도 0
  return diff > 0 ? Math.floor(diff / 60_000) : 0;
}

/** 실제 퇴근 시간이 퇴근 예상 시간보다 몇 분 이른지(내림). 이르지 않거나 값이 없거나 읽을 수 없으면 0. */
export function earlyLeaveMinutes(outcome: PunchOutcome): number {
  if (outcome.status !== 'recorded' || !outcome.leaveWorkAt || !outcome.clockOutTime) {
    return 0;
  }

  // 1분이 안 되는 차이(예상 시각 직전에 찍은 경우)는 조기 퇴근으로 보지 않는다
  return minutesBetween(outcome.clockOutTime, outcome.leaveWorkAt);
}

/** 출근 결과 화면에 크게 보여 줄 퇴근 예상 시간. 출근이 기록되고 읽을 수 있는 예상 시간이 있을 때만. */
export function leaveTimeFor(kind: PunchKind, outcomes: PunchOutcome[]): string | undefined {
  if (kind !== 'IN') {
    return undefined;
  }

  for (const outcome of outcomes) {
    if (outcome.status === 'recorded' && outcome.leaveWorkAt && !Number.isNaN(toMillis(outcome.leaveWorkAt))) {
      return outcome.leaveWorkAt;
    }
  }

  return undefined;
}

export function isEarlyLeave(outcome: PunchOutcome): boolean {
  return earlyLeaveMinutes(outcome) > 0;
}

export function soundFor(outcomes: PunchOutcome[]): 'success' | 'warning' | 'failure' {
  if (outcomes.some(isEarlyLeave)) return 'warning';

  return outcomes.some((outcome) => outcome.status === 'recorded') ? 'success' : 'failure';
}

export type FailureMessageKey =
  | 'result.noClockInToday'
  | 'result.alreadyClockedIn'
  | 'result.alreadyClockedOut'
  | 'result.noAttendanceRecord'
  | 'result.failed';

/** 실패 사유에 맞는 안내 문구 키. 모르는 서버 문구는 undefined (화면이 서버 문구를 그대로 보여 준다). */
export function failureMessageKey(reason: string): FailureMessageKey | undefined {
  if (reason === NO_CLOCK_IN_TODAY) return 'result.noClockInToday';
  if (reason === ALREADY_CLOCKED_IN) return 'result.alreadyClockedIn';
  if (reason === ALREADY_CLOCKED_OUT) return 'result.alreadyClockedOut';
  // 서버에 그날의 근태 기록이 만들어지지 않은 사용자 (출근 요청이 404 로 거절된다)
  if (reason.includes('No exist attendance record')) return 'result.noAttendanceRecord';
  if (reason === 'UNKNOWN') return 'result.failed';

  return undefined;
}

const LEAVE_DIGIT_MIN = 64;
const LEAVE_DIGIT_MAX = 160;
// 퇴근 시간 카드의 좌우 안쪽 여백(p-6) 합
const LEAVE_CARD_PADDING = 48;

/**
 * 퇴근 시간 큰 카드의 글자 크기. "18:02" 의 폭은 글자 크기의 약 2.9배라 카드 안쪽 폭에 맞추고,
 * 화면이 낮으면 사람 카드가 밀려나지 않게 높이로도 묶는다(두 칸 배치 1/5, 한 칸 배치 12%).
 */
export function leaveDigitSize(cardWidth: number, windowHeight: number, wide: boolean): number {
  const byWidth = (cardWidth - LEAVE_CARD_PADDING) / 2.9;
  const byHeight = windowHeight * (wide ? 0.2 : 0.12);

  return Math.max(LEAVE_DIGIT_MIN, Math.floor(Math.min(LEAVE_DIGIT_MAX, byWidth, byHeight)));
}
