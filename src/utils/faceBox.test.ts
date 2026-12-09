import assert from 'node:assert/strict';
import test from 'node:test';

import { scaleBox } from './faceBox.ts';

test('scaleBox: 가로로 긴 이미지는 세로 여백만큼 내려간다', () => {
  assert.deepEqual(
    scaleBox({ x: 100, y: 50, width: 200, height: 100 }, { width: 1000, height: 500 }, { width: 500, height: 500 }),
    { x: 50, y: 150, width: 100, height: 50 },
  );
});

test('scaleBox: 세로로 긴 이미지는 가로 여백만큼 밀린다', () => {
  assert.deepEqual(
    scaleBox({ x: 100, y: 50, width: 200, height: 100 }, { width: 500, height: 1000 }, { width: 500, height: 500 }),
    { x: 175, y: 25, width: 100, height: 50 },
  );
});
