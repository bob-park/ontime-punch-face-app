import assert from 'node:assert/strict';
import test from 'node:test';

import { greetingKey } from './greeting.ts';

test('greetingKey: 시간대별 인사말 키', () => {
  const cases: [number, string][] = [
    [0, 'clock.dawn'],
    [5, 'clock.dawn'],
    [6, 'clock.morning'],
    [10, 'clock.morning'],
    [11, 'clock.lunch'],
    [13, 'clock.lunch'],
    [14, 'clock.afternoon'],
    [17, 'clock.afternoon'],
    [18, 'clock.evening'],
    [23, 'clock.evening'],
  ];

  for (const [hour, key] of cases) {
    assert.equal(greetingKey(hour), key, `${hour}시`);
  }
});
