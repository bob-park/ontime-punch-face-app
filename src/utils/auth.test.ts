import assert from 'node:assert/strict';
import test from 'node:test';

import { isAuthFailure, isManagerOrAbove } from './auth.ts';

test('isManagerOrAbove: 관리자와 매니저만', () => {
  assert.equal(isManagerOrAbove('ROLE_ADMIN'), true);
  assert.equal(isManagerOrAbove('ROLE_MANAGER'), true);
  assert.equal(isManagerOrAbove('ROLE_USER'), false);
  assert.equal(isManagerOrAbove(undefined), false);
});

test('isAuthFailure: 서버가 인증 실패라고 답한 경우만', () => {
  assert.equal(isAuthFailure({ code: 'invalid_grant' }), true);
  assert.equal(isAuthFailure({ response: { status: 401 } }), true);
  assert.equal(isAuthFailure(new TypeError('Network request failed')), false);
  assert.equal(isAuthFailure({ response: { status: 503 } }), false);
  assert.equal(isAuthFailure(new Error('timeout')), false);
});
