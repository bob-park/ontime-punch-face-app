import assert from 'node:assert/strict';
import test from 'node:test';

import {
  type PunchApi,
  type RecognizedFace,
  UNREGISTERED,
  errorReason,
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
    { id: '2', workingDate: TODAY },
    { id: '3', workingDate: TODAY },
  ];

  assert.equal(pickTodayRecordId(records, TODAY), '3');
  assert.equal(pickTodayRecordId([{ id: '1', workingDate: '2026-12-08' }], TODAY), undefined);
});

test('출근: 등록된 사람만 기록하고 한 명의 실패가 다른 사람을 막지 않는다', async () => {
  const { api, calls } = fakeApi({
    clockIn: async (req) => {
      if (req.userUniqueId === B) throw Object.assign(new Error('conflict'), { detail: '이미 출근' });
    },
  });

  const outcomes = await recordPunches('IN', [face(A), face(UNREGISTERED), face(B)], coords, TODAY, api);

  assert.deepEqual(
    outcomes.map((o) => o.status),
    ['recorded', 'unregistered', 'failed'],
  );
  assert.equal(outcomes[2].status === 'failed' && outcomes[2].reason, '이미 출근');
  assert.equal(calls.clockIn.length, 2);
  assert.deepEqual(calls.clockIn[0], { userUniqueId: A, workType: 'OFFICE', ...coords });
});

test('퇴근: 어제 기록만 있으면 서버에 퇴근을 보내지 않는다', async () => {
  const { api, calls } = fakeApi({ getRecords: async () => [{ id: '1', workingDate: '2026-12-08' }] });

  const outcomes = await recordPunches('OUT', [face(A)], coords, TODAY, api);

  assert.deepEqual(outcomes, [{ face: face(A), status: 'failed', reason: 'NO_CLOCK_IN_TODAY' }]);
  assert.equal(calls.clockOut.length, 0);
  assert.deepEqual(calls.getRecords[0], { userUniqueId: A, startDate: TODAY, endDate: TODAY });
});

test('퇴근: 오늘 출근 기록의 id 로 퇴근한다', async () => {
  const { api, calls } = fakeApi({ getRecords: async () => [{ id: '13286', workingDate: TODAY }] });

  const outcomes = await recordPunches('OUT', [face(A)], coords, TODAY, api);

  assert.equal(outcomes[0].status, 'recorded');
  assert.deepEqual(calls.clockOut, [{ userUniqueId: A, attendanceRecordId: '13286', ...coords }]);
});

test('퇴근: 기록 조회가 실패한 사람만 실패한다', async () => {
  const { api } = fakeApi({
    getRecords: async (req) => {
      if (req.userUniqueId === A) throw new Error('boom');
      return [{ id: '7', workingDate: TODAY }];
    },
  });

  const outcomes = await recordPunches('OUT', [face(A), face(B)], coords, TODAY, api);

  assert.deepEqual(
    outcomes.map((o) => o.status),
    ['failed', 'recorded'],
  );
  assert.equal(outcomes[0].status === 'failed' && outcomes[0].reason, 'boom');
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
