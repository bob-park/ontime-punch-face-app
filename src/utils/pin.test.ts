import assert from 'node:assert/strict';
import test from 'node:test';

import { PIN_LOCKOUT_MS, PIN_MAX_ATTEMPTS, isFacesLocked, isValidPin, nextPinFailure } from './pin.ts';

test('isValidPin: 숫자 4자리 또는 6자리만', () => {
  for (const pin of ['0000', '1234', '000000', '987654']) {
    assert.equal(isValidPin(pin), true, pin);
  }

  for (const pin of ['', '123', '12345', '1234567', '12a4', ' 1234', '１２３４']) {
    assert.equal(isValidPin(pin), false, JSON.stringify(pin));
  }
});

test('isFacesLocked: PIN 이 있고 풀지 않았을 때만 잠김', () => {
  assert.equal(isFacesLocked(true, false), true);
  assert.equal(isFacesLocked(true, true), false);
  assert.equal(isFacesLocked(false, false), false);
});

test('nextPinFailure: 정해진 횟수만큼 틀리면 잠그고 횟수를 되돌린다', () => {
  const now = 1_000;
  let state: { failures: number; lockedUntil?: number } = { failures: 0 };

  for (let i = 1; i < PIN_MAX_ATTEMPTS; i++) {
    state = nextPinFailure(state.failures, now);
    assert.deepEqual(state, { failures: i, lockedUntil: undefined });
  }

  assert.deepEqual(nextPinFailure(state.failures, now), { failures: 0, lockedUntil: now + PIN_LOCKOUT_MS });
});
