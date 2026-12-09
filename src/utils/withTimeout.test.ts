import assert from 'node:assert/strict';
import test from 'node:test';

import withTimeout from './withTimeout.ts';

test('withTimeout: 제때 끝나면 그 값을 돌려준다', async () => {
  assert.equal(await withTimeout(Promise.resolve('ok'), 50), 'ok');
});

test('withTimeout: 끝나지 않으면 제한 시간 뒤 reject 한다', async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 10), /timeout/);
});

test('withTimeout: 원래 오류는 그대로 전달한다', async () => {
  await assert.rejects(withTimeout(Promise.reject(new Error('boom')), 50), /boom/);
});
