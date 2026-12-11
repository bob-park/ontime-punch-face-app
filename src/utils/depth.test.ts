import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DEPTH,
  type DepthVerdict,
  depthBoxFromCamera,
  isSameBox,
  judgeDepth,
  measureDepth,
  stepVerify,
  timeoutVerdict,
} from './depth.ts';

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

test('judgeDepth: 점이 200개 미만인 상자는 unknown', () => {
  assert.equal(judgeDepth(frame(bowl(0.00004)), W, { x0: 75, y0: 40, x1: 85, y1: 50 }), 'unknown');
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

// Math.random 없이 늘 같은 센서 잡음(약 1.5mm)
const noise = (x: number, y: number) => 0.0015 * Math.sin(x * 12.9898 + y * 78.233);
const noisyFlat = (x: number, y: number) => 0.3 + noise(x, y);
/** 상자 왼쪽부터 세로줄 순서로 상자의 ratio 만큼을 dz 만큼 옮긴다 */
const strip = (ratio: number, dz: number) => {
  const count = Math.round(ratio * (BOX.x1 - BOX.x0) * (BOX.y1 - BOX.y0));
  const rows = BOX.y1 - BOX.y0;
  return (x: number, y: number) => {
    const i = (x - BOX.x0) * rows + (y - BOX.y0);
    const inBox = x >= BOX.x0 && x < BOX.x1 && y >= BOX.y0 && y < BOX.y1;
    return noisyFlat(x, y) + (inBox && i < count ? dz : 0);
  };
};

const SURFACES: [string, (x: number, y: number) => number, 'flat' | 'live'][] = [
  ['잡음 있는 평면', noisyFlat, 'flat'],
  ['평면 + 15% 가 20mm 앞(엄지)', strip(0.15, -0.02), 'flat'],
  ['평면 + 10% 가 60mm 앞', strip(0.1, -0.06), 'flat'],
  ['평면 + 10% 가 100mm 뒤(가장자리 뒤 몸)', strip(0.1, 0.1), 'flat'],
  ['평면 + 19% 가 50mm 뒤', strip(0.19, 0.05), 'flat'],
  ['굴곡 있는 면', bowl(0.00004), 'live'],
  ['잡음 있는 굴곡 면', (x, y) => bowl(0.00004)(x, y) + noise(x, y), 'live'],
  // trimmedRmsM 약 4.3mm. 실기기 실제 얼굴의 가장 낮은 값(4.2mm) 근처
  ['굴곡이 얕은 잡음 있는 면', (x, y) => bowl(0.000036)(x, y) + noise(x, y), 'live'],
  // 아래는 한 평면 검사(20% 를 빼고 맞춤)를 넘는 두 번째 면. 두 평면 검사가 막는다
  ['평면 + 25% 가 20mm 앞(화면 위 엄지)', strip(0.25, -0.02), 'flat'],
  ['평면 + 30% 가 50mm 뒤', strip(0.3, 0.05), 'flat'],
  ['평면 + 50% 가 50mm 뒤', strip(0.5, 0.05), 'flat'],
];

for (const [name, z, expected] of SURFACES) {
  test(`judgeDepth: ${name} → ${expected}`, () => {
    const data = frame(z);
    const m = measureDepth(data, W, BOX);
    assert.equal(judgeDepth(data, W, BOX), expected, `trimmedRmsM=${m.trimmedRmsM}`);
  });
}

test('judgeDepth: 30mm 단차가 있는 두 평면은 flat', () => {
  const data = frame((x, y) => noisyFlat(x, y) + (x < CX ? 0.03 : 0));
  assert.equal(judgeDepth(data, W, BOX), 'flat', `twoPlaneRmsM=${measureDepth(data, W, BOX).twoPlaneRmsM}`);
});

test('judgeDepth: 범위 안이지만 잘라 낸 굴곡이 15mm 를 넘으면 unknown', () => {
  const data = frame((x, y) => bowl(0.00019)(x, y) + noise(x, y));
  const m = measureDepth(data, W, BOX);
  assert.ok(m.rangeM < DEPTH.MAX_RANGE_M && m.rmsM < DEPTH.MAX_RMS_M && m.trimmedRmsM > 0.02);
  assert.equal(judgeDepth(data, W, BOX), 'unknown');
});

test('judgeDepth: 0.6m 보다 먼 얼굴은 far', () => {
  assert.equal(
    judgeDepth(
      frame((x, y) => bowl(0.00004)(x, y) + 0.52),
      W,
      BOX,
    ),
    'far',
  );
});

test('measureDepth: 남긴 점의 깊이 중앙값과 잘라 낸 RMS 를 돌려준다', () => {
  const m = measureDepth(frame(strip(0.15, -0.02)), W, BOX);
  assert.ok(Math.abs(m.medianM - 0.3) < 0.002);
  assert.ok(m.trimmedRmsM < m.rmsM);
  const empty = measureDepth(
    frame(() => 0),
    W,
    BOX,
  );
  assert.ok(Number.isNaN(empty.medianM) && Number.isNaN(empty.trimmedRmsM));
});

// 두 평면 측정값
const step = (x: number, y: number) => noisyFlat(x, y) + (x < CX ? 0.03 : 0);
const TWO_PLANE_FLATS: [string, (x: number, y: number) => number][] = [
  ['잡음 있는 평면', noisyFlat],
  ['평면 + 25% 가 20mm 앞(화면 위 엄지)', strip(0.25, -0.02)],
  ['30mm 단차가 있는 두 평면', step],
];

for (const [name, z] of TWO_PLANE_FLATS) {
  test(`measureDepth: ${name} 은 두 평면으로 설명된다`, () => {
    const m = measureDepth(frame(z), W, BOX);
    assert.ok(m.twoPlaneRmsM < 0.0015, `twoPlaneRmsM=${m.twoPlaneRmsM}`);
  });
}

test('measureDepth: 잡음 있는 굴곡 면의 두 평면 RMS 는 평면들보다 크다', () => {
  const flats = TWO_PLANE_FLATS.map(([, z]) => measureDepth(frame(z), W, BOX).twoPlaneRmsM);
  const face = measureDepth(
    frame((x, y) => bowl(0.00004)(x, y) + noise(x, y)),
    W,
    BOX,
  ).twoPlaneRmsM;
  assert.ok(Number.isFinite(face) && face > Math.max(...flats), `face=${face} flats=${flats.join(',')}`);
});

test('isSameBox: 같은 상자·조금 움직인 상자는 같고, 중심이 폭의 0.6배 움직이면 다르다', () => {
  const box = { x: 100, y: 200, width: 200, height: 260 };
  assert.equal(isSameBox(box, box), true);
  assert.equal(isSameBox(box, { ...box, x: 130, y: 190 }), true);
  assert.equal(isSameBox(box, { ...box, x: 100 + 0.6 * 200 }), false);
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

// 한 요청의 프레임들을 차례로 넣어 최종 판정(없으면 시간 초과 판정)을 얻는다
const runVerify = (frames: DepthVerdict[]) => {
  let progress: ReturnType<typeof stepVerify> = { lives: 0 };

  for (const frame of frames) {
    progress = stepVerify(progress, frame);

    if (progress.done) {
      return progress.done;
    }
  }

  return `timeout:${timeoutVerdict(progress)}`;
};

test('stepVerify: live 는 연속 두 프레임이어야 통과한다', () => {
  assert.equal(runVerify(['live']), 'timeout:unknown');
  assert.equal(runVerify(['live', 'live']), 'live');
});

test('stepVerify: unknown·far 프레임은 연속 live 를 끊는다', () => {
  assert.equal(runVerify(['live', 'unknown', 'live']), 'timeout:unknown');
  assert.equal(runVerify(['live', 'far', 'live']), 'timeout:unknown');
  assert.equal(runVerify(['live', 'unknown', 'live', 'live']), 'live');
});

test('stepVerify: flat 은 어느 프레임에서든 즉시 끝낸다', () => {
  assert.equal(runVerify(['flat', 'live', 'live']), 'flat');
  assert.equal(runVerify(['live', 'flat', 'live', 'live']), 'flat');
  assert.equal(runVerify(['unknown', 'far', 'flat']), 'flat');
});

test('timeoutVerdict: 마지막 프레임이 far 일 때만 far, 그 밖에는 unknown', () => {
  assert.equal(runVerify([]), 'timeout:unknown');
  assert.equal(runVerify(['far']), 'timeout:far');
  assert.equal(runVerify(['unknown', 'far']), 'timeout:far');
  assert.equal(runVerify(['far', 'unknown']), 'timeout:unknown');
  assert.equal(runVerify(['far', 'live']), 'timeout:unknown');
});

test('judgeDepth: 두 평면 측정값이 NaN 이어도 그것만으로 flat 이 되지 않는다', () => {
  // 잡음 없는 평면은 두 평면 값이 NaN 이지만 한 평면 검사에서 flat 으로 잡힌다
  const flat = frame(() => 0.3);
  assert.ok(Number.isNaN(measureDepth(flat, W, BOX).twoPlaneRmsM));
  assert.equal(judgeDepth(flat, W, BOX), 'flat');
});
