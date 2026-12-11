import assert from 'node:assert/strict';
import test from 'node:test';

import { migrateLivenessMode, resolveLivenessMode } from './livenessMode.ts';

test('migrateLivenessMode: 버전 0 의 depthCheck 를 옮긴다', () => {
  assert.deepEqual(migrateLivenessMode({ depthCheck: true, pinFailures: 2 }, 0), {
    livenessMode: 'depth',
    pinFailures: 2,
  });
  assert.deepEqual(migrateLivenessMode({ depthCheck: false }, 0), { livenessMode: 'challenge' });
  assert.deepEqual(migrateLivenessMode({}, 0), { livenessMode: 'challenge' });
});

test('migrateLivenessMode: 버전 1 이나 객체가 아닌 값은 그대로', () => {
  assert.deepEqual(migrateLivenessMode({ livenessMode: 'off' }, 1), { livenessMode: 'off' });
  assert.equal(migrateLivenessMode(undefined, 0), undefined);
  assert.equal(migrateLivenessMode(null, 0), null);
});

test('resolveLivenessMode: 깊이 카메라가 없으면 depth 는 challenge', () => {
  assert.equal(resolveLivenessMode('depth', true), 'depth');
  assert.equal(resolveLivenessMode('depth', false), 'challenge');
  assert.equal(resolveLivenessMode('challenge', true), 'challenge');
  assert.equal(resolveLivenessMode('off', true), 'off');
  assert.equal(resolveLivenessMode('off', false), 'off');
});

test('resolveLivenessMode: 모르는 값은 challenge', () => {
  for (const mode of [undefined, null, '', 'OFF', true, 0]) {
    assert.equal(resolveLivenessMode(mode, true), 'challenge', JSON.stringify(mode));
  }
});
