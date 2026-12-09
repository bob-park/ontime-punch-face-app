import assert from 'node:assert/strict';
import test from 'node:test';

import { faceErrorKey } from './faceError.ts';

test('faceErrorKey: 상태 코드별 안내 문구 키', () => {
  assert.equal(faceErrorKey(422), 'faces.error.faceCount');
  assert.equal(faceErrorKey(409), 'faces.error.duplicate');
  assert.equal(faceErrorKey(400), 'faces.error.image');
  assert.equal(faceErrorKey(413), 'faces.error.image');
  assert.equal(faceErrorKey(503), 'faces.error.retry');
  assert.equal(faceErrorKey(undefined), 'faces.error.retry');
});
