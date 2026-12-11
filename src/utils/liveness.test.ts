import assert from 'node:assert/strict';
import test from 'node:test';

import {
  type FaceIdentity,
  type FaceSample,
  LIVENESS,
  isSameFace,
  pickChallenges,
  startLiveness,
  stepLiveness,
  toFaceSample,
} from './liveness.ts';

const neutral: FaceSample = { yaw: 0, eyeOpen: 0.9, smile: 0.1 };
/** 기준 자세를 유지해 action 까지 보낸다 */
const toAction = (s: ReturnType<typeof startLiveness>, t: number) =>
  stepLiveness(stepLiveness(s, neutral, t), neutral, t + LIVENESS.NEUTRAL_HOLD_MS);

test('pickChallenges 는 고개 돌리기 하나와 깜박임·미소 하나를 뽑고, 8가지 순서가 모두 나온다', () => {
  const seen = new Set<string>();
  // 0.25·0.75 를 세 번씩 조합해 차례로 넣는다
  for (let i = 0; i < 8; i++) {
    const values = [1, 2, 4].map((bit) => (Math.floor(i / bit) % 2 ? 0.75 : 0.25));
    const pair = pickChallenges(() => values.shift() ?? 0);
    assert.equal(pair.filter((c) => c === 'left' || c === 'right').length, 1);
    assert.equal(pair.filter((c) => c === 'blink' || c === 'smile').length, 1);
    seen.add(pair.join(','));
  }
  for (const v of [0, 0.4999, 0.5, 0.9999]) {
    const pair = pickChallenges(() => v);
    assert.equal(pair.filter((c) => c === 'left' || c === 'right').length, 1);
    assert.equal(pair.filter((c) => c === 'blink' || c === 'smile').length, 1);
  }
  assert.equal(seen.size, 8);
});

test('기준 자세가 300ms 이어져야 지시가 나온다', () => {
  let s = startLiveness(['left', 'smile'], 0);
  s = stepLiveness(s, neutral, 0);
  assert.equal(stepLiveness(s, neutral, 299).phase, 'neutral');
  assert.equal(stepLiveness(s, neutral, 300).phase, 'action');
});

test('기준 자세가 깨지면 유지 시간을 다시 센다', () => {
  let s = startLiveness(['left', 'smile'], 0);
  s = stepLiveness(s, neutral, 0);
  s = stepLiveness(s, { ...neutral, smile: 0.9 }, 200);
  s = stepLiveness(s, neutral, 250);
  assert.equal(stepLiveness(s, neutral, 400).phase, 'neutral');
  assert.equal(stepLiveness(s, neutral, 550).phase, 'action');
});

test('지시 전에 이미 한 동작은 통과도 실패도 아니다', () => {
  let s = startLiveness(['smile', 'left'], 0);
  s = stepLiveness(s, { yaw: 30, eyeOpen: 0.9, smile: 0.95 }, 100);
  assert.equal(s.phase, 'neutral');
  assert.equal(s.index, 0);
});

test('두 지시를 통과하고 정면을 보면 passed', () => {
  let s = toAction(startLiveness(['left', 'smile'], 0), 0);
  s = stepLiveness(s, { ...neutral, yaw: 25 }, 400);
  assert.deepEqual([s.index, s.phase], [1, 'neutral']);
  s = toAction(s, 500);
  s = stepLiveness(s, { ...neutral, smile: 0.8 }, 900);
  assert.equal(s.phase, 'front');
  s = stepLiveness(s, { ...neutral, yaw: 15 }, 950);
  assert.equal(s.phase, 'front');
  s = stepLiveness(s, neutral, 1000);
  assert.equal(s.phase, 'front');
  assert.equal(stepLiveness(s, neutral, 1000 + LIVENESS.NEUTRAL_HOLD_MS).phase, 'passed');
});

/** 두 지시를 통과시켜 front 까지 보낸다(front 진입 시각 900) */
const toFront = () => {
  let s = toAction(startLiveness(['left', 'smile'], 0), 0);
  s = stepLiveness(s, { ...neutral, yaw: 25 }, 400);
  s = toAction(s, 500);
  return stepLiveness(s, { ...neutral, smile: 0.8 }, 900);
};

test('정면 확인은 한 표본이 아니라 유지 시간이 필요하다', () => {
  let s = toFront();
  s = stepLiveness(s, neutral, 1000);
  assert.equal(stepLiveness(s, neutral, 1000 + LIVENESS.NEUTRAL_HOLD_MS - 1).phase, 'front');
  assert.equal(stepLiveness(s, neutral, 1000 + LIVENESS.NEUTRAL_HOLD_MS).phase, 'passed');
});

test('정면 확인 중 고개를 돌리면 유지 시간을 다시 센다', () => {
  let s = toFront();
  s = stepLiveness(s, neutral, 1000);
  s = stepLiveness(s, { ...neutral, yaw: 25 }, 1200);
  s = stepLiveness(s, neutral, 1250);
  assert.equal(stepLiveness(s, neutral, 1400).phase, 'front');
  assert.equal(stepLiveness(s, neutral, 1250 + LIVENESS.NEUTRAL_HOLD_MS).phase, 'passed');
});

test('정면 확인에도 제한 시간이 있다', () => {
  let s = toFront();
  s = stepLiveness(s, { ...neutral, yaw: 25 }, 1000);
  assert.equal(stepLiveness(s, undefined, 900 + LIVENESS.STEP_TIMEOUT_MS).phase, 'failed');
});

test('반대 방향으로 돌리면 즉시 실패', () => {
  const s = toAction(startLiveness(['left', 'smile'], 0), 0);
  assert.equal(stepLiveness(s, { ...neutral, yaw: -25 }, 400).phase, 'failed');
  const r = toAction(startLiveness(['right', 'smile'], 0), 0);
  assert.equal(stepLiveness(r, { ...neutral, yaw: 25 }, 400).phase, 'failed');
});

test('깜박임은 감은 표본이 한 번만 잡혀도 통과한다', () => {
  let s = toAction(startLiveness(['blink', 'smile'], 0), 0);
  s = stepLiveness(s, { ...neutral, eyeOpen: 0.1 }, 400);
  assert.equal(s.phase, 'action');
  s = stepLiveness(s, neutral, 700);
  assert.deepEqual([s.index, s.phase], [1, 'neutral']);
});

test('눈을 감은 채로 있으면 깜박임이 아니다', () => {
  let s = toAction(startLiveness(['blink', 'smile'], 0), 0);
  s = stepLiveness(s, { ...neutral, eyeOpen: 0.1 }, 400);
  assert.equal(stepLiveness(s, { ...neutral, eyeOpen: 0.1 }, 5300).phase, 'failed');
});

test('표본이 없어도 제한 시간이 지나면 실패한다', () => {
  const s = startLiveness(['left', 'smile'], 0);
  assert.equal(stepLiveness(s, undefined, 4999), s);
  assert.equal(stepLiveness(s, undefined, 5000).phase, 'failed');
  const a = toAction(startLiveness(['left', 'smile'], 0), 0);
  assert.equal(stepLiveness(a, undefined, 300 + 5000).phase, 'failed');
});

test('분류 값이 없으면 기준 자세가 성립하지 않아 결국 실패한다', () => {
  let s = startLiveness(['left', 'smile'], 0);
  s = stepLiveness(s, { yaw: 0 }, 0);
  s = stepLiveness(s, { yaw: 0 }, 1000);
  assert.equal(s.phase, 'neutral');
  assert.equal(stepLiveness(s, { yaw: 0 }, 5000).phase, 'failed');
});

test('passed 와 failed 는 더 바뀌지 않는다', () => {
  const failed = stepLiveness(startLiveness(['left', 'smile'], 0), undefined, 5000);
  assert.equal(stepLiveness(failed, neutral, 6000), failed);
});

test('toFaceSample: 부호, 두 눈 중 작은 값, 범위 밖 값은 버림', () => {
  assert.deepEqual(
    toFaceSample(
      { yawAngle: 12, leftEyeOpenProbability: 0.9, rightEyeOpenProbability: 0.4, smilingProbability: 0.2 },
      -1,
    ),
    { yaw: -12, eyeOpen: 0.4, smile: 0.2 },
  );
  assert.deepEqual(toFaceSample({ yawAngle: 5, leftEyeOpenProbability: -1, smilingProbability: 2 }, 1), {
    yaw: 5,
    eyeOpen: undefined,
    smile: undefined,
  });
});

test('오른쪽 지시는 yaw 가 -20 이하이면 통과한다', () => {
  let s = toAction(startLiveness(['right', 'smile'], 0), 0);
  s = stepLiveness(s, { ...neutral, yaw: -LIVENESS.YAW_TURN_DEG }, 400);
  assert.deepEqual([s.index, s.phase], [1, 'neutral']);
});

test('끝까지 감지 않은 깜박임(0.3 초과에서 머묾)은 통과가 아니다', () => {
  let s = toAction(startLiveness(['blink', 'smile'], 0), 0);
  s = stepLiveness(s, { ...neutral, eyeOpen: 0.5 }, 400);
  s = stepLiveness(s, { ...neutral, eyeOpen: 0.31 }, 450);
  s = stepLiveness(s, neutral, 500);
  assert.deepEqual([s.index, s.phase], [0, 'action']);
});

test('눈 뜸 값이 없으면 깜박임이 통과하지 않는다', () => {
  let s = toAction(startLiveness(['blink', 'smile'], 0), 0);
  s = stepLiveness(s, { yaw: 0, smile: 0.1 }, 400);
  s = stepLiveness(s, { yaw: 0, smile: 0.1 }, 500);
  assert.deepEqual([s.index, s.phase, s.eyesClosed], [0, 'action', false]);
});

test('toFaceSample: 한쪽 눈 값만 있으면 eyeOpen 은 undefined', () => {
  assert.equal(
    toFaceSample({ yawAngle: 0, leftEyeOpenProbability: 0.9, smilingProbability: 0.1 }, 1).eyeOpen,
    undefined,
  );
  assert.equal(toFaceSample({ yawAngle: 0, rightEyeOpenProbability: 0.9 }, 1).eyeOpen, undefined);
});

const box: FaceIdentity = { x: 100, y: 100, width: 200, height: 200 };

test('isSameFace: 두 쪽 다 trackingId 가 있으면 id 로만 본다', () => {
  assert.equal(isSameFace({ ...box, trackingId: 3 }, { ...box, x: 900, trackingId: 3 }), true);
  assert.equal(isSameFace({ ...box, trackingId: 3 }, { ...box, trackingId: 4 }), false);
});

test('isSameFace: id 가 없으면 조금 움직인 상자는 같은 얼굴', () => {
  assert.equal(isSameFace(box, { x: 140, y: 90, width: 220, height: 210 }), true);
});

test('isSameFace: id 가 없으면 중심이 폭의 절반 이상 뛰면 다른 얼굴', () => {
  assert.equal(isSameFace(box, { ...box, x: 100 + 200 * LIVENESS.FACE_JUMP_RATIO }), false);
});

test('isSameFace: id 가 없으면 넓이가 2배를 넘게 바뀌면 다른 얼굴', () => {
  // 중심은 그대로 두고 넓이만 키운다
  assert.equal(isSameFace(box, { x: 50, y: 50, width: 300, height: 300 }), false);
  assert.equal(isSameFace({ x: 50, y: 50, width: 300, height: 300 }, box), false);
});

test('isSameFace: 한쪽만 id 가 있으면 상자로 본다', () => {
  assert.equal(isSameFace({ ...box, trackingId: 1 }, { ...box, x: 110 }), true);
  assert.equal(isSameFace(box, { ...box, x: 400, trackingId: 1 }), false);
});

test('깜박임 지시 중 왼쪽으로 고개를 돌리면 실패', () => {
  const s = toAction(startLiveness(['blink', 'left'], 0), 0);
  assert.equal(stepLiveness(s, { ...neutral, yaw: LIVENESS.YAW_TURN_DEG }, 400).phase, 'failed');
});

test('미소 지시 중 오른쪽으로 고개를 돌리면 실패', () => {
  const s = toAction(startLiveness(['smile', 'left'], 0), 0);
  assert.equal(stepLiveness(s, { ...neutral, yaw: -LIVENESS.YAW_TURN_DEG }, 400).phase, 'failed');
});

test('미소 지시 중 15° 정도 돌아간 것은 실패가 아니고 미소도 통과한다', () => {
  let s = toAction(startLiveness(['smile', 'left'], 0), 0);
  s = stepLiveness(s, { ...neutral, yaw: 15 }, 400);
  assert.equal(s.phase, 'action');
  s = stepLiveness(s, { ...neutral, yaw: 15, smile: 0.8 }, 450);
  assert.deepEqual([s.index, s.phase], [1, 'neutral']);
});

test('깜박임 지시 전 기준 자세 단계에서 고개를 돌리는 것은 실패가 아니다', () => {
  let s = startLiveness(['blink', 'left'], 0);
  s = stepLiveness(s, { ...neutral, yaw: 30 }, 100);
  s = stepLiveness(s, { ...neutral, yaw: -30 }, 200);
  assert.equal(s.phase, 'neutral');
});

test('미소 지시 중 고개를 돌리며 웃으면 돌린 쪽이 이겨 실패', () => {
  const s = toAction(startLiveness(['smile', 'left'], 0), 0);
  assert.equal(stepLiveness(s, { ...neutral, yaw: 25, smile: 0.8 }, 400).phase, 'failed');
});
