import assert from 'node:assert/strict';
import test from 'node:test';

import { type FaceSample, LIVENESS, pickChallenges, startLiveness, stepLiveness, toFaceSample } from './liveness.ts';

const neutral: FaceSample = { yaw: 0, eyeOpen: 0.9, smile: 0.1 };
/** 기준 자세를 유지해 action 까지 보낸다 */
const toAction = (s: ReturnType<typeof startLiveness>, t: number) =>
  stepLiveness(stepLiveness(s, neutral, t), neutral, t + LIVENESS.NEUTRAL_HOLD_MS);

test('pickChallenges 는 서로 다른 두 지시를 뽑는다', () => {
  for (const r of [0, 0.3, 0.6, 0.99]) {
    const [a, b] = pickChallenges(() => r);
    assert.notEqual(a, b);
  }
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
  assert.equal(stepLiveness(s, { ...neutral, yaw: 15 }, 950).phase, 'front');
  assert.equal(stepLiveness(s, neutral, 1000).phase, 'passed');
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
