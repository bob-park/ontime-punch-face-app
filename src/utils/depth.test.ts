import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEPTH, depthBoxFromCamera, judgeDepth, measureDepth } from './depth.ts';

const W = 160;
const H = 90;
const BOX = { x0: 60, y0: 25, x1: 100, y1: 65 };
const CX = 80;
const CY = 45;

const frame = (z: (x: number, y: number) => number, stride = W) => {
  const data = new Float32Array(stride * H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) data[y * stride + x] = z(x, y);
  return data;
};
const bowl = (k: number) => (x: number, y: number) => 0.28 + k * ((x - CX) ** 2 + (y - CY) ** 2);

test('judgeDepth: 평면은 flat', () => {
  assert.equal(
    judgeDepth(
      frame(() => 0.3),
      W,
      BOX,
    ),
    'flat',
  );
});

test('judgeDepth: 기울어진 평면도 flat', () => {
  assert.equal(
    judgeDepth(
      frame((x, y) => 0.3 + 0.0005 * x + 0.0003 * y),
      W,
      BOX,
    ),
    'flat',
  );
});

test('judgeDepth: 굴곡 있는 면은 live', () => {
  const data = frame(bowl(0.00004));
  assert.equal(judgeDepth(data, W, BOX), 'live');
  const m = measureDepth(data, W, BOX);
  assert.ok(m.rmsM > DEPTH.FLAT_RMS_M && m.rmsM < DEPTH.MAX_RMS_M);
  assert.equal(m.validRatio, 1);
});

test('judgeDepth: 배경이 섞이면 unknown', () => {
  assert.equal(
    judgeDepth(
      frame((x) => (x < CX ? 0.3 : 2)),
      W,
      BOX,
    ),
    'unknown',
  );
});

test('judgeDepth: 얼굴로 보기에 너무 큰 굴곡은 unknown', () => {
  assert.equal(judgeDepth(frame(bowl(0.0003)), W, BOX), 'unknown');
});

test('judgeDepth: 유효 점이 80% 미만이면 unknown', () => {
  const data = frame(bowl(0.00004));
  for (let y = BOX.y0; y < BOX.y1; y += 1) for (let x = BOX.x0; x < BOX.x0 + 12; x += 1) data[y * W + x] = Number.NaN;
  assert.equal(judgeDepth(data, W, BOX), 'unknown');
});

test('judgeDepth: 0·NaN·Infinity 만 있으면 unknown', () => {
  for (const v of [0, Number.NaN, Number.POSITIVE_INFINITY, -1]) {
    assert.equal(
      judgeDepth(
        frame(() => v),
        W,
        BOX,
      ),
      'unknown',
    );
  }
});

test('judgeDepth: 점이 30개 미만인 상자는 unknown', () => {
  assert.equal(judgeDepth(frame(bowl(0.00004)), W, { x0: 78, y0: 43, x1: 83, y1: 48 }), 'unknown');
});

test('judgeDepth: 한 줄짜리 상자(평면 맞춤 불가)는 live 가 아니다', () => {
  assert.notEqual(judgeDepth(frame(bowl(0.00004)), W, { x0: 40, y0: 45, x1: 120, y1: 46 }), 'live');
});

const sprinkle = (data: Float32Array, every: number, value: number) => {
  let i = 0;
  for (let y = BOX.y0; y < BOX.y1; y += 1)
    for (let x = BOX.x0; x < BOX.x1; x += 1) {
      if (i % every === 0) data[y * W + x] = value;
      i += 1;
    }
  return data;
};

test('judgeDepth: 먼 배경 점이 조금 섞여도 실제 얼굴은 live', () => {
  const data = sprinkle(frame(bowl(0.00004)), 100, 2);
  assert.equal(judgeDepth(data, W, BOX), 'live');
  assert.ok(measureDepth(data, W, BOX).rmsM < DEPTH.MAX_RMS_M);
});

test('judgeDepth: 먼 배경 점이 조금 섞여도 평면은 flat', () => {
  assert.equal(
    judgeDepth(
      sprinkle(
        frame(() => 0.3),
        100,
        2,
      ),
      W,
      BOX,
    ),
    'flat',
  );
});

test('judgeDepth: 배경이 20% 넘게 섞이면 unknown', () => {
  const data = frame(bowl(0.00004));
  for (let y = BOX.y0; y < BOX.y1; y += 1) for (let x = BOX.x0; x < BOX.x0 + 10; x += 1) data[y * W + x] = 2;
  assert.equal(judgeDepth(data, W, BOX), 'unknown');
});

test('measureDepth: 중앙값에서 0.15m 넘게 벗어난 점은 유효 점으로 세지 않는다', () => {
  const data = sprinkle(
    frame(() => 0.3),
    100,
    2,
  );
  const m = measureDepth(data, W, BOX);
  assert.equal(m.points, 1600 - 16);
  assert.equal(m.validRatio, (1600 - 16) / 1600);
});

test('measureDepth: stride 가 너비와 달라도 같은 값을 읽는다', () => {
  const a = measureDepth(frame(bowl(0.00004)), W, BOX);
  const b = measureDepth(frame(bowl(0.00004), 168), 168, BOX);
  assert.deepEqual(a, b);
});

test('depthBoxFromCamera: 카메라 좌표를 회전 없이 깊이 픽셀로 옮긴다', () => {
  const box = depthBoxFromCamera(
    [
      { x: 0.25, y: 0.2 },
      { x: 0.25, y: 0.8 },
      { x: 0.5, y: 0.2 },
      { x: 0.5, y: 0.8 },
    ],
    W,
    H,
  );
  assert.deepEqual(box, { x0: 40, y0: 18, x1: 80, y1: 72 });
});

test('depthBoxFromCamera: 프레임 밖으로 나간 상자는 잘린다', () => {
  const box = depthBoxFromCamera(
    [
      { x: -0.2, y: 0.9 },
      { x: 0.1, y: 1.3 },
    ],
    W,
    H,
  );
  assert.deepEqual(box, { x0: 0, y0: 81, x1: 16, y1: 90 });
});
