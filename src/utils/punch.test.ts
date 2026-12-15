import assert from 'node:assert/strict';
import test from 'node:test';

import {
  type PunchApi,
  type RecognizedFace,
  UNREGISTERED,
  earlyLeaveMinutes,
  errorReason,
  failureMessageKey,
  isEarlyLeave,
  leaveDigitSize,
  leaveTimeFor,
  minutesBetween,
  pickTodayRecordId,
  recordPunches,
  soundFor,
} from './punch.ts';

const box = { x: 0, y: 0, width: 10, height: 10 };
const A = '1119240219726532608';
const B = '1119240219726532609';
const face = (userUniqueId: string): RecognizedFace => ({ userUniqueId, similarity: 0.9, box });
const coords = { latitude: 37.5, longitude: 127.0 };
const TODAY = '2026-12-09';

function fakeApi(over: Partial<PunchApi> = {}) {
  const calls = { clockIn: [] as unknown[], clockOut: [] as unknown[], getRecords: [] as unknown[] };
  const api: PunchApi = {
    clockIn: async (req) => {
      calls.clockIn.push(req);
      return over.clockIn?.(req);
    },
    clockOut: async (req) => {
      calls.clockOut.push(req);
      return over.clockOut?.(req);
    },
    getRecords: async (req) => {
      calls.getRecords.push(req);
      return (await over.getRecords?.(req)) ?? [];
    },
  };

  return { api, calls };
}

test('pickTodayRecordId: 오늘 기록 중 마지막 것', () => {
  const records = [
    { id: '1', workingDate: '2026-12-08' },
    { id: '2', workingDate: TODAY, clockInTime: '2026-12-09T08:50:00' },
    { id: '3', workingDate: TODAY, clockInTime: '2026-12-09T08:51:00' },
  ];

  assert.equal(pickTodayRecordId(records, TODAY), '3');
  assert.equal(pickTodayRecordId([{ id: '1', workingDate: '2026-12-08' }], TODAY), undefined);
});

test('출근: 크기가 같으면 앞의 얼굴만 기록하고 나머지는 미등록이어도 skipped', async () => {
  const { api, calls } = fakeApi();

  const outcomes = await recordPunches('IN', [face(A), face(UNREGISTERED), face(B)], coords, TODAY, api);

  assert.deepEqual(
    outcomes.map((o) => o.status),
    ['recorded', 'skipped', 'skipped'],
  );
  assert.equal(calls.clockIn.length, 1);
  assert.deepEqual(calls.clockIn[0], { userUniqueId: A, workType: 'OFFICE', ...coords });
});

test('출근: 서버 실패 사유를 결과에 담는다', async () => {
  const { api } = fakeApi({
    clockIn: async () => {
      throw Object.assign(new Error('conflict'), { detail: '이미 출근' });
    },
  });

  const [outcome] = await recordPunches('IN', [face(A)], coords, TODAY, api);

  assert.equal(outcome.status === 'failed' && outcome.reason, '이미 출근');
});

test('퇴근: 어제 기록만 있으면 서버에 퇴근을 보내지 않는다', async () => {
  const { api, calls } = fakeApi({ getRecords: async () => [{ id: '1', workingDate: '2026-12-08' }] });

  const outcomes = await recordPunches('OUT', [face(A)], coords, TODAY, api);

  assert.deepEqual(outcomes, [{ face: face(A), status: 'failed', reason: 'NO_CLOCK_IN_TODAY' }]);
  assert.equal(calls.clockOut.length, 0);
  assert.deepEqual(calls.getRecords[0], { userUniqueId: A, startDate: TODAY, endDate: TODAY });
});

test('퇴근: 오늘 출근 기록의 id 로 퇴근한다', async () => {
  const { api, calls } = fakeApi({
    getRecords: async () => [{ id: '13286', workingDate: TODAY, clockInTime: '2026-12-09T08:51:00' }],
  });

  const outcomes = await recordPunches('OUT', [face(A)], coords, TODAY, api);

  assert.equal(outcomes[0].status, 'recorded');
  assert.deepEqual(calls.clockOut, [{ userUniqueId: A, attendanceRecordId: '13286', ...coords }]);
});

test('퇴근: 기록 조회가 실패하면 실패하고, 다른 얼굴은 대신 기록하지 않는다', async () => {
  const { api, calls } = fakeApi({
    getRecords: async () => {
      throw new Error('boom');
    },
  });

  const outcomes = await recordPunches('OUT', [face(A), face(B)], coords, TODAY, api);

  assert.deepEqual(
    outcomes.map((o) => o.status),
    ['failed', 'skipped'],
  );
  assert.equal(outcomes[0].status === 'failed' && outcomes[0].reason, 'boom');
  assert.equal(calls.getRecords.length, 1);
  assert.equal(calls.clockOut.length, 0);
});

test('soundFor: 한 명이라도 기록되면 성공음', () => {
  assert.equal(soundFor([]), 'failure');
  assert.equal(soundFor([{ face: face(UNREGISTERED), status: 'unregistered' }]), 'failure');
  assert.equal(
    soundFor([
      { face: face(UNREGISTERED), status: 'unregistered' },
      { face: face(A), status: 'recorded' },
    ]),
    'success',
  );
});

test('errorReason: detail, message, UNKNOWN 순', () => {
  assert.equal(errorReason({ detail: 'd', message: 'm' }), 'd');
  assert.equal(errorReason(new Error('m')), 'm');
  assert.equal(errorReason(undefined), 'UNKNOWN');
});

test('출근: 응답의 퇴근 예상 시간을 결과에 담는다', async () => {
  const { api } = fakeApi({ clockIn: async () => ({ leaveWorkAt: '2026-12-09T18:00:00' }) });

  const outcomes = await recordPunches('IN', [face(A)], coords, TODAY, api);

  assert.deepEqual(outcomes, [{ face: face(A), status: 'recorded', leaveWorkAt: '2026-12-09T18:00:00' }]);
});

test('퇴근: 응답의 퇴근 예상 시간과 실제 퇴근 시간을 결과에 담는다', async () => {
  const { api } = fakeApi({
    getRecords: async () => [{ id: '7', workingDate: TODAY, clockInTime: '2026-12-09T08:51:00' }],
    clockOut: async () => ({ leaveWorkAt: '2026-12-09T18:00:00', clockOutTime: '2026-12-09T17:20:00' }),
  });

  const [outcome] = await recordPunches('OUT', [face(A)], coords, TODAY, api);

  assert.deepEqual(outcome, {
    face: face(A),
    status: 'recorded',
    leaveWorkAt: '2026-12-09T18:00:00',
    clockOutTime: '2026-12-09T17:20:00',
  });
  assert.equal(isEarlyLeave(outcome), true);
});

test('isEarlyLeave: 실제 퇴근이 예상보다 이를 때만 참', () => {
  const recorded = (leaveWorkAt?: string, clockOutTime?: string) =>
    ({ face: face(A), status: 'recorded', leaveWorkAt, clockOutTime }) as const;

  assert.equal(isEarlyLeave(recorded('2026-12-09T18:00:00', '2026-12-09T17:59:00')), true);
  // 1분이 안 되는 차이는 경고하지 않는다
  assert.equal(isEarlyLeave(recorded('2026-12-09T18:00:00', '2026-12-09T17:59:59')), false);
  assert.equal(isEarlyLeave(recorded('2026-12-09T18:00:00', '2026-12-09T18:00:00')), false);
  assert.equal(isEarlyLeave(recorded('2026-12-09T18:00:00', '2026-12-09T18:30:00')), false);
  // 출근 응답(실제 퇴근 시간 없음)이나 값이 빠진 응답은 경고하지 않는다
  assert.equal(isEarlyLeave(recorded('2026-12-09T18:00:00')), false);
  assert.equal(isEarlyLeave(recorded(undefined, '2026-12-09T17:00:00')), false);
  assert.equal(isEarlyLeave(recorded('nonsense', '2026-12-09T17:00:00')), false);
  assert.equal(isEarlyLeave({ face: face(A), status: 'failed', reason: 'x' }), false);
});

test('soundFor: 조기 퇴근이 한 명이라도 있으면 경고음', () => {
  assert.equal(
    soundFor([
      { face: face(A), status: 'recorded', leaveWorkAt: '2026-12-09T18:00:00', clockOutTime: '2026-12-09T18:05:00' },
      { face: face(B), status: 'recorded', leaveWorkAt: '2026-12-09T18:00:00', clockOutTime: '2026-12-09T16:00:00' },
    ]),
    'warning',
  );
});

test('earlyLeaveMinutes: 이른 만큼을 분으로 내림하고, 1분 미만이거나 이르지 않으면 0', () => {
  const recorded = (leaveWorkAt?: string, clockOutTime?: string) =>
    ({ face: face(A), status: 'recorded', leaveWorkAt, clockOutTime }) as const;

  assert.equal(earlyLeaveMinutes(recorded('2026-12-09T18:00:00', '2026-12-09T17:20:00')), 40);
  assert.equal(earlyLeaveMinutes(recorded('2026-12-09T18:00:00', '2026-12-09T17:58:30')), 1);
  assert.equal(earlyLeaveMinutes(recorded('2026-12-09T18:00:00', '2026-12-09T17:59:30')), 0);
  assert.equal(earlyLeaveMinutes(recorded('2026-12-09T18:00:00', '2026-12-09T18:00:00')), 0);
  assert.equal(earlyLeaveMinutes(recorded('2026-12-09T18:00:00')), 0);
  assert.equal(earlyLeaveMinutes({ face: face(UNREGISTERED), status: 'unregistered' }), 0);
});

test('퇴근: 오늘 기록이 있어도 출근 시각이 없으면 NO_CLOCK_IN_TODAY, 퇴근 호출 없음', async () => {
  // 서버는 그날의 기록을 미리 만들어 두고 출근 때 채운다
  const { api, calls } = fakeApi({ getRecords: async () => [{ id: '9', workingDate: TODAY }] });

  const outcomes = await recordPunches('OUT', [face(A)], coords, TODAY, api);

  assert.deepEqual(outcomes, [{ face: face(A), status: 'failed', reason: 'NO_CLOCK_IN_TODAY' }]);
  assert.equal(calls.clockOut.length, 0);
  assert.equal(pickTodayRecordId([{ id: '9', workingDate: TODAY }], TODAY), undefined);
});

test('earlyLeaveMinutes: 초 아래 자리(마이크로초)가 있어도 계산한다', () => {
  const outcome = {
    face: face(A),
    status: 'recorded',
    leaveWorkAt: '2026-12-09T18:00:00',
    clockOutTime: '2026-12-09T17:19:59.999999',
  } as const;

  assert.equal(earlyLeaveMinutes(outcome), 40);
  assert.equal(isEarlyLeave(outcome), true);
});

test('출근: 응답에 퇴근 시각이 있어도 담지 않는다 (출근 카드에 조기 퇴근 경고가 뜨지 않게)', async () => {
  const { api } = fakeApi({
    clockIn: async () => ({ leaveWorkAt: '2026-12-09T18:00:00', clockOutTime: '2026-12-09T12:00:00' }),
  });

  const [outcome] = await recordPunches('IN', [face(A)], coords, TODAY, api);

  assert.deepEqual(outcome, { face: face(A), status: 'recorded', leaveWorkAt: '2026-12-09T18:00:00' });
  assert.equal(isEarlyLeave(outcome), false);
});

test('failureMessageKey: 아는 실패 사유는 안내 문구 키로, 모르는 서버 문구는 그대로 보여 주도록 undefined', () => {
  assert.equal(failureMessageKey('NO_CLOCK_IN_TODAY'), 'result.noClockInToday');
  assert.equal(failureMessageKey('Not found : No exist attendance record.'), 'result.noAttendanceRecord');
  assert.equal(failureMessageKey('UNKNOWN'), 'result.failed');
  assert.equal(failureMessageKey('이미 출근 처리되었습니다.'), undefined);
});

test('퇴근: 오늘 기록에 이미 퇴근 시각이 있으면 ALREADY_CLOCKED_OUT, 퇴근 호출 없음', async () => {
  const { api, calls } = fakeApi({
    getRecords: async () => [
      { id: '7', workingDate: TODAY, clockInTime: '2026-12-09T08:51:00', clockOutTime: '2026-12-09T18:02:00' },
    ],
  });

  const outcomes = await recordPunches('OUT', [face(A)], coords, TODAY, api);

  assert.deepEqual(outcomes, [{ face: face(A), status: 'failed', reason: 'ALREADY_CLOCKED_OUT' }]);
  assert.equal(calls.clockOut.length, 0);
  assert.equal(failureMessageKey('ALREADY_CLOCKED_OUT'), 'result.alreadyClockedOut');
});

test('출근: 오늘 기록에 이미 출근 시각이 있으면 ALREADY_CLOCKED_IN, 출근 호출 없음', async () => {
  const { api, calls } = fakeApi({
    getRecords: async () => [{ id: '7', workingDate: TODAY, clockInTime: '2026-12-09T08:51:00' }],
  });

  const outcomes = await recordPunches('IN', [face(A)], coords, TODAY, api);

  assert.deepEqual(outcomes, [{ face: face(A), status: 'failed', reason: 'ALREADY_CLOCKED_IN' }]);
  assert.deepEqual(calls.getRecords, [{ userUniqueId: A, startDate: TODAY, endDate: TODAY }]);
  assert.equal(calls.clockIn.length, 0);
  assert.equal(failureMessageKey('ALREADY_CLOCKED_IN'), 'result.alreadyClockedIn');
});

test('출근: 오늘 기록이 있어도 출근 시각이 없으면(미리 만들어진 기록) 출근을 기록한다', async () => {
  const { api, calls } = fakeApi({ getRecords: async () => [{ id: '9', workingDate: TODAY }] });

  const [outcome] = await recordPunches('IN', [face(A)], coords, TODAY, api);

  assert.equal(outcome.status, 'recorded');
  assert.equal(calls.clockIn.length, 1);
});

const sized = (userUniqueId: string, side: number): RecognizedFace => ({
  userUniqueId,
  similarity: 0.9,
  box: { x: 0, y: 0, width: side, height: side },
});

test('가장 큰 얼굴 한 명만 기록하고 나머지는 skipped', async () => {
  const { api, calls } = fakeApi();
  const outcomes = await recordPunches('IN', [sized(A, 10), sized(B, 30)], coords, TODAY, api);
  assert.deepEqual(
    outcomes.map((o) => o.status),
    ['skipped', 'recorded'],
  );
  assert.equal(calls.clockIn.length, 1);
  assert.equal((calls.clockIn[0] as { userUniqueId: string }).userUniqueId, B);
  assert.equal(calls.getRecords.length, 1);
});

test('가장 큰 얼굴이 미등록이면 아무도 기록하지 않는다', async () => {
  const { api, calls } = fakeApi();
  const outcomes = await recordPunches('IN', [sized(UNREGISTERED, 30), sized(A, 10)], coords, TODAY, api);
  assert.deepEqual(
    outcomes.map((o) => o.status),
    ['unregistered', 'skipped'],
  );
  assert.equal(calls.clockIn.length, 0);
});

test('skipped 만 있으면 실패음', () => {
  assert.equal(soundFor([{ face: sized(A, 10), status: 'skipped' }]), 'failure');
});

test('minutesBetween: 출근부터 퇴근 예상까지의 분', () => {
  assert.equal(minutesBetween('2026-12-15T09:02:00', '2026-12-15T18:02:00'), 540);
  assert.equal(minutesBetween('2026-12-15T09:02:30', '2026-12-15T18:02:00'), 539);
  assert.equal(minutesBetween('2026-12-15T09:02:00.123456', '2026-12-15T18:02:00.654321'), 540);
  assert.equal(minutesBetween('2026-12-15T18:02:00', '2026-12-15T09:02:00'), 0);
  assert.equal(minutesBetween('2026-12-15T09:02:00', '2026-12-15T09:02:00'), 0);
  assert.equal(minutesBetween('2026-12-15T09:02:00', 'not a date'), 0);
});

test('leaveTimeFor: 출근이 기록되고 퇴근 예상 시간이 있을 때만', () => {
  const me = face('u1');
  const recorded = { face: me, status: 'recorded', leaveWorkAt: '2026-12-15T18:02:00' } as const;

  assert.equal(leaveTimeFor('IN', [{ face: me, status: 'skipped' }, recorded]), '2026-12-15T18:02:00');
  assert.equal(leaveTimeFor('OUT', [recorded]), undefined);
  assert.equal(leaveTimeFor('IN', [{ face: me, status: 'recorded' }]), undefined);
  assert.equal(leaveTimeFor('IN', [{ face: me, status: 'recorded', leaveWorkAt: 'not a date' }]), undefined);
  assert.equal(leaveTimeFor('IN', [{ face: me, status: 'failed', reason: 'X' }]), undefined);
  assert.equal(leaveTimeFor('IN', []), undefined);
});

test('leaveDigitSize: 카드 폭과 화면 높이 안에 들어가는 글자 크기', () => {
  // 아이패드 가로: 폭이 넉넉해도 160 을 넘지 않는다
  assert.equal(leaveDigitSize(620, 1032, true), 160);
  // 아이폰 세로: "18:02"(글자 크기의 2.9배)가 안쪽 폭 297 에 들어간다
  assert.equal(leaveDigitSize(345, 852, false), 102);
  // 좁고 낮은 창: 사람 카드 자리를 남기려고 높이의 12% 를 넘지 않는다
  assert.equal(leaveDigitSize(345, 700, false), 84);
  // 아이폰 가로(두 칸): 높이 393 의 1/5 을 넘지 않는다
  assert.equal(leaveDigitSize(333, 393, true), 78);
  // 아주 좁아도 64 아래로 내려가지 않는다
  assert.equal(leaveDigitSize(200, 852, false), 64);
});
