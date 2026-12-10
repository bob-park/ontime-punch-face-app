# 출퇴근 위조 방지 1단계 (지시 방식) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 출퇴근 촬영 전에 무작위 지시 2개(고개 왼쪽/오른쪽, 깜박임, 미소)를 통과해야만 촬영·기록되게 하고, 한 번 촬영에 가장 큰 얼굴 한 명만 기록한다.

**Architecture:** 지시 판정은 카메라와 분리된 순수 상태 기계(`src/utils/liveness.ts`)로 두고 `node --test` 로 검증한다. `useFaceTrigger` 가 감지기 값(MLKit `Face`)을 표본으로 바꿔 상태 기계에 넣고, 통과하면 기존 촬영 흐름을 그대로 탄다. iOS 도 Android 와 같은 MLKit 감지기를 쓰도록 바꾸며, 이것이 가능한지는 Task 1 스파이크로 먼저 확인한다.

**Tech Stack:** Expo SDK 58 / React Native 0.88, `react-native-vision-camera` 5.2.5, `react-native-vision-camera-face-detector` 2.1.0 (MLKit), `react-native-reanimated` 4, `expo-haptics`, NativeWind, i18next, `node --test`.

**Spec:** [`docs/superpowers/specs/2026-12-10-punch-anti-spoofing-design.md`](../specs/2026-12-10-punch-anti-spoofing-design.md) — 1단계(4.3)만. 깊이 판정(5.3), 도용 경고, 프로필 설정 줄은 이 계획에 없다.

## Global Constraints

- 브랜치 `feature/punch-anti-spoofing`. 커밋 prefix 는 `docs/agents/workflows/git.md` (`feat`/`fix`/`build`/`docs`/`test`/`refactor`).
- 검사가 실패·오류·판정 불가일 때 통과로 처리하지 않는다(fail closed).
- 얼굴 등록 화면(`src/app/face-capture.tsx`)의 동작은 바뀌지 않는다. `FaceCamera` 에 `liveness` 를 주지 않으면 지금과 똑같이 동작해야 한다.
- iOS 시뮬레이터 빌드가 계속 되어야 한다.
- 지시 4종 중 서로 다른 2개를 무작위 순서로. 지시당 제한 시간 5000ms, 기준 자세 유지 300ms, 고개 20°, 정면 10°, 눈 뜸 0.7 / 감음 0.3, 미소 0.7 / 미소 아님 0.4. 모두 한 곳의 상수.
- 문구는 `src/shared/i18n/locales/ko.json`, `en.json` 둘 다. light/dark 모두 확인.
- 화면 시안: 지시 화면 B, 거절 배너 C — `docs/superpowers/mockups/anti-spoofing.html`.
- 코드 규칙은 `AGENTS.md` 와 `docs/agents/` (섹션 주석 `// state`, `// hooks`, `// handle` 등, 경로 alias `@/`).
- `.env` 등 secret 파일은 수정하지 않는다.

## Review Focus

1. **분류 값이 안 나오는 프레임**(어둡거나 얼굴이 작아 눈 뜸·미소 확률이 `undefined` 또는 0~1 밖): 통과도 크래시도 아니고, 기준 자세가 성립하지 않아 제한 시간 뒤 실패해야 한다. → Task 2 테스트.
2. **감지 콜백이 멈춤**(표본이 더 안 들어옴): 표본이 없어도 제한 시간이 지나면 실패해야 한다. → Task 2 테스트(`sample` 없이 시간만 흐름), Task 4 의 주기 tick.
3. **프레임이 드문 기기에서의 깜박임**: 감은 표본이 한 번만 잡혀도(뜸 → 감음 1회 → 뜸) 통과해야 한다. → Task 2 테스트.
4. **지시 도중 화면을 나감**(취소, 30초 유휴 시간 초과): 촬영·실패음·배너가 나오지 않아야 한다. → Task 4 구현 항목, Task 6 실기기 확인.
5. **가장 큰 얼굴이 미등록이고 옆 얼굴이 등록된 사람**: 아무도 기록되지 않아야 한다. → Task 3 테스트.

---

### Task 1: 스파이크 — iOS 기기에서 MLKit 감지기 (버리는 코드, 사용자 확인 필요)

본 구현 전에 사실을 확인하는 단계다. 코드는 커밋하지 않고, 결과만 스펙에 적는다. Task 2·3 은 이 결과와 무관하므로 먼저 또는 나란히 진행해도 된다. **Task 4 는 이 Task 의 결과가 있어야 시작한다.**

**Files:**
- 임시 수정(커밋 금지): `react-native.config.js`, `src/shared/components/camera/FaceCamera.ios.tsx`, `ios/Podfile.lock`
- Modify(커밋): `docs/superpowers/specs/2026-12-10-punch-anti-spoofing-design.md` — 끝에 "## 8. 스파이크 1 결과" 추가

**Interfaces:**
- Produces (스펙 8절에 기록, Task 4 가 사용):
  - `MLKIT_IOS_OK: yes/no`
  - iOS 링크 방법(시뮬레이터에서 빼는 정확한 명령)과, 네이티브 모듈이 없을 때 JS 모듈을 최상위 `import` 해도 앱이 뜨는지
  - `YAW_LEFT_SIGN` — 사용자가 **자기 기준 왼쪽**으로 고개를 돌렸을 때 `face.yawAngle` 의 부호. iOS, Android 각각 (`1` 또는 `-1`)
  - `runClassifications` 를 켠 상태의 `onFacesDetected` 호출 빈도(대략 초당 횟수), iOS·Android 각각

- [ ] **Step 1: iOS 에 감지기 링크**

`react-native.config.js` 의 `'react-native-vision-camera-face-detector': { platforms: { ios: null } }` 를 환경 변수로 끌 수 있게 임시로 바꾼다(예: `process.env.NO_MLKIT === '1'` 일 때만 `ios: null`). `cd ios && pod install`.

- [ ] **Step 2: 값 표시용 임시 화면**

`FaceCamera.ios.tsx` 를 임시로 `FaceCamera.tsx`(Android 구현)와 같은 MLKit `Camera` 로 바꾸고 `runClassifications` 를 켠다. 가장 큰 얼굴의 `yawAngle`, `leftEyeOpenProbability`, `rightEyeOpenProbability`, `smilingProbability` 와 초당 콜백 횟수를 화면에 큰 글자로 표시한다.

- [ ] **Step 3: iOS 실기기 빌드 → 사용자 확인**

Run: `yarn ios --device`
사용자에게 요청: 정면 / 자기 기준 왼쪽 / 오른쪽 / 눈 감기 / 미소 때 화면에 보이는 값을 알려 달라고 한다. 기록한다.

- [ ] **Step 4: Android 실기기에서 같은 값 확인**

`FaceCamera.tsx` 에 같은 임시 표시를 넣고 `yarn android --device`. 사용자에게 같은 다섯 자세의 값을 받는다.

- [ ] **Step 5: 시뮬레이터 빌드 확인**

Run: `NO_MLKIT=1 pod install`(ios 디렉토리) 후 `yarn ios`
Expected: 빌드 성공, 앱이 뜨고 출근 버튼을 누르면 "카메라를 사용할 수 없습니다" 안내가 나온다(크래시 없음).

- [ ] **Step 6: 결과 기록, 임시 코드 되돌리기**

Run: `git checkout -- react-native.config.js src/shared/components/camera ios/Podfile.lock`
스펙 8절에 Interfaces 의 네 항목을 적고 커밋한다.

```bash
git add docs/superpowers/specs/2026-12-10-punch-anti-spoofing-design.md
git commit -m "docs: iOS MLKit 스파이크 결과 기록"
```

- [ ] **Step 7: 게이트**

`MLKIT_IOS_OK: no` 이면 **멈추고 사용자에게 보고한다**(스펙 4.3: 4.1 의 B 로 갈지는 사용자가 정한다). `yes` 이면 결과를 사용자에게 요약해 알리고 계속한다.

---

### Task 2: 지시 판정 상태 기계 (순수 함수)

**Files:**
- Create: `src/utils/liveness.ts`
- Test: `src/utils/liveness.test.ts`

**Interfaces:**
- Produces:

```ts
export type Challenge = 'left' | 'right' | 'blink' | 'smile';
/** yaw > 0 은 사용자 기준 왼쪽. eyeOpen 은 두 눈 중 작은 값. 값을 못 얻으면 undefined. */
export interface FaceSample { yaw: number; eyeOpen?: number; smile?: number }
export type LivenessPhase = 'neutral' | 'action' | 'front' | 'passed' | 'failed';
export interface LivenessState {
  challenges: Challenge[];
  index: number;          // 지금 지시의 순번(0부터)
  phase: LivenessPhase;
  phaseSince: number;     // 이 phase 에 들어온 시각(ms)
  neutralSince?: number;  // 기준 자세가 이어지기 시작한 시각
  eyesClosed: boolean;    // blink 지시 중 감은 표본을 봤는지
}
export const LIVENESS = {
  YAW_TURN_DEG: 20, YAW_FRONT_DEG: 10,
  EYE_OPEN: 0.7, EYE_CLOSED: 0.3,
  SMILE_ON: 0.7, SMILE_OFF: 0.4,
  NEUTRAL_HOLD_MS: 300, STEP_TIMEOUT_MS: 5000,
};
export function pickChallenges(random?: () => number): [Challenge, Challenge];
export function startLiveness(challenges: Challenge[], now: number): LivenessState;
/** sample 이 없으면 시간만 흐른 것으로 본다. 바뀐 것이 없으면 같은 객체를 돌려준다. */
export function stepLiveness(state: LivenessState, sample: FaceSample | undefined, now: number): LivenessState;
export function toFaceSample(
  face: { yawAngle: number; leftEyeOpenProbability?: number; rightEyeOpenProbability?: number; smilingProbability?: number },
  yawLeftSign: 1 | -1,
): FaceSample;
```

규칙(스펙 5.2):

- `neutral`: 기준 자세 = `|yaw| ≤ YAW_FRONT_DEG` 이고 `eyeOpen ≥ EYE_OPEN` 이고 `smile ≤ SMILE_OFF`. `NEUTRAL_HOLD_MS` 동안 이어지면 `action` 으로. 기준 자세가 깨지면 `neutralSince` 를 지운다. `eyeOpen`/`smile` 이 `undefined` 면 기준 자세가 아니다. 이 phase 의 다른 동작(웃음, 고개 돌림)은 실패가 아니다.
- `action`: `left` 는 `yaw ≥ YAW_TURN_DEG`, `right` 는 `yaw ≤ -YAW_TURN_DEG`, `smile` 은 `smile ≥ SMILE_ON`, `blink` 는 `eyeOpen ≤ EYE_CLOSED` 를 본 뒤 `eyeOpen ≥ EYE_OPEN`. `left`/`right` 에서 반대 방향이 임계값을 넘으면 즉시 `failed`. 충족하면 다음 지시의 `neutral`, 마지막 지시였으면 `front`.
- `front`: `|yaw| ≤ YAW_FRONT_DEG` 이면 `passed`.
- `neutral`/`action`/`front` 모두 `now - phaseSince ≥ STEP_TIMEOUT_MS` 이면 `failed`. `passed`/`failed` 는 더 바뀌지 않는다.
- `toFaceSample`: `yaw = yawAngle * yawLeftSign`, `eyeOpen = min(left, right)`. 확률이 `undefined` 이거나 0~1 밖이면 해당 필드는 `undefined`.

- [ ] **Step 1: 실패하는 테스트 작성** — `src/utils/liveness.test.ts`

```ts
import assert from 'node:assert/strict';
import test from 'node:test';

import { LIVENESS, type FaceSample, pickChallenges, startLiveness, stepLiveness, toFaceSample } from './liveness.ts';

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
    toFaceSample({ yawAngle: 12, leftEyeOpenProbability: 0.9, rightEyeOpenProbability: 0.4, smilingProbability: 0.2 }, -1),
    { yaw: -12, eyeOpen: 0.4, smile: 0.2 },
  );
  assert.deepEqual(toFaceSample({ yawAngle: 5, leftEyeOpenProbability: -1, smilingProbability: 2 }, 1), {
    yaw: 5,
    eyeOpen: undefined,
    smile: undefined,
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/utils/liveness.test.ts`
Expected: FAIL (`Cannot find module ... liveness.ts`)

- [ ] **Step 3: `src/utils/liveness.ts` 구현**

Interfaces 의 시그니처와 규칙대로. `pickChallenges` 는 4개 중 첫 번째를 뽑고 남은 3개 중 두 번째를 뽑는다. `stepLiveness` 는 입력 상태를 수정하지 않는다.

- [ ] **Step 4: 통과 확인**

Run: `node --test src/utils/liveness.test.ts`
Expected: PASS (12 tests)

- [ ] **Step 5: 커밋**

```bash
git add src/utils/liveness.ts src/utils/liveness.test.ts
git commit -m "feat: 출퇴근 지시 판정 상태 기계 추가"
```

---

### Task 3: 한 번 촬영에 한 명만 기록

**Files:**
- Modify: `src/utils/punch.ts` (`PunchOutcome`, `recordPunches`)
- Modify: `src/utils/punch.test.ts`
- Modify: `src/domain/attendance/components/PunchOutcomeCard.tsx`, `src/domain/attendance/components/PunchPhoto.tsx` (`skipped` 표시)
- Modify: `src/shared/i18n/locales/ko.json`, `en.json`

**Interfaces:**
- Produces: `PunchOutcome` 에 `{ face: RecognizedFace; status: 'skipped' }` 추가. `recordPunches` 의 시그니처는 그대로이고, `box.width * box.height` 가 가장 큰 얼굴(같으면 앞의 것) 하나만 지금처럼 처리하며 나머지는 API 호출 없이 `skipped` 로 돌려준다. 결과 순서는 지금처럼 `faces` 와 같다.

- [ ] **Step 1: 실패하는 테스트 추가** — `src/utils/punch.test.ts`

기존 테스트 중 여러 명이 모두 기록되는 것을 전제한 것은 아래 동작에 맞게 고친다. 새 테스트:

```ts
const sized = (userUniqueId: string, side: number): RecognizedFace => ({
  userUniqueId,
  similarity: 0.9,
  box: { x: 0, y: 0, width: side, height: side },
});

test('가장 큰 얼굴 한 명만 기록하고 나머지는 skipped', async () => {
  const { api, calls } = fakeApi();
  const outcomes = await recordPunches('IN', [sized(A, 10), sized(B, 30)], coords, TODAY, api);
  assert.deepEqual(outcomes.map((o) => o.status), ['skipped', 'recorded']);
  assert.equal(calls.clockIn.length, 1);
  assert.equal((calls.clockIn[0] as { userUniqueId: string }).userUniqueId, B);
  assert.equal(calls.getRecords.length, 1);
});

test('가장 큰 얼굴이 미등록이면 아무도 기록하지 않는다', async () => {
  const { api, calls } = fakeApi();
  const outcomes = await recordPunches('IN', [sized(UNREGISTERED, 30), sized(A, 10)], coords, TODAY, api);
  assert.deepEqual(outcomes.map((o) => o.status), ['unregistered', 'skipped']);
  assert.equal(calls.clockIn.length, 0);
});

test('skipped 만 있으면 실패음', () => {
  assert.equal(soundFor([{ face: sized(A, 10), status: 'skipped' }]), 'failure');
});
```

(`fakeApi` 가 `{ api, calls }` 를 돌려주지 않으면 파일의 기존 사용법에 맞춘다.)

- [ ] **Step 2: 실패 확인**

Run: `node --test src/utils/punch.test.ts`
Expected: 새 테스트 FAIL

- [ ] **Step 3: `recordPunches` 수정, `skipped` 타입 추가**

- [ ] **Step 4: 통과 확인**

Run: `yarn test`
Expected: 전체 PASS

- [ ] **Step 5: 결과 화면에 `skipped` 표시**

`PunchOutcomeCard`, `PunchPhoto` 에서 `skipped` 를 `unregistered` 와 같은 모양(같은 색·테두리)으로 그리되 문구만 다르게 한다. 이름을 알면 이름을 보여 준다(`usePunch` 가 `unregistered` 가 아닌 얼굴의 이름을 이미 조회한다). 문구:

| key | ko | en |
| --- | --- | --- |
| `result.skippedTag` | 기록하지 않음 | Not recorded |
| `result.skipped` | 한 번에 한 명만 기록합니다 · 기록하지 않았습니다 | One person at a time · not recorded |

- [ ] **Step 6: 검사와 커밋**

Run: `yarn lint && yarn prettier && yarn test`

```bash
git add src/utils/punch.ts src/utils/punch.test.ts src/domain/attendance/components src/shared/i18n/locales
git commit -m "feat: 한 번 촬영에 가장 큰 얼굴 한 명만 기록"
```

---

### Task 4: 카메라에 지시 판정 연결 (Android + iOS)

**전제:** Task 1 의 스펙 8절(`MLKIT_IOS_OK: yes`, `YAW_LEFT_SIGN`, iOS 링크 방법).

**Files:**
- Modify: `src/shared/components/camera/constants.ts` — `YAW_LEFT_SIGN`, `LIVENESS_TICK_MS`
- Modify: `src/shared/components/camera/FaceCamera.types.ts`
- Modify: `src/shared/components/camera/useFaceTrigger.tsx`
- Modify: `src/shared/components/camera/FaceCamera.tsx`
- Modify 또는 Delete: `src/shared/components/camera/FaceCamera.ios.tsx`
- Modify: `react-native.config.js`, `ios/Podfile.lock`

**Interfaces:**
- Consumes (Task 2): `pickChallenges`, `startLiveness`, `stepLiveness`, `toFaceSample`, `FaceSample`, `Challenge`, `LivenessState`.
- Produces:

```ts
// FaceCamera.types.ts
export interface LivenessView {
  phase: 'neutral' | 'action' | 'front';
  challenge?: Challenge;   // phase 가 'action' 일 때만
  index: number;           // 0부터
  total: number;           // 2
  startedAt: number;       // 이 phase 가 시작된 Date.now()
}
export interface FaceCameraProps {
  active: boolean;
  onFaceVisibleChange?: (visible: boolean) => void;
  onCapture: (photo: CapturedPhoto) => void;
  /** true 면 지시를 통과해야 촬영한다. 없으면 지금처럼 얼굴 유지만으로 촬영한다. */
  liveness?: boolean;
  /** phase 나 지시 순번이 바뀔 때만 불린다. 지시가 진행 중이 아니면 undefined. */
  onLivenessChange?: (view: LivenessView | undefined) => void;
  /** 지시 실패(제한 시간, 반대 방향). 그 뒤로는 active 가 false→true 로 바뀌기 전까지 다시 시작하지 않는다. */
  onLivenessFail?: () => void;
}
```

- `useFaceTrigger` 가 돌려주는 함수는 `reportFace(ratio: number, sample?: FaceSample)` 로 바꾼다(`reportFaceRatio` 대체).
- `constants.ts`: `YAW_LEFT_SIGN: Record<'ios' | 'android', 1 | -1>` (값은 스펙 8절), `LIVENESS_TICK_MS = 200`.

- [ ] **Step 1: `useFaceTrigger` 에 지시 흐름 추가**

`liveness` 가 꺼져 있으면 코드 경로가 지금과 같아야 한다. 켜져 있을 때:

- 얼굴이 보이기 시작하면(`ratio ≥ MIN_FACE_RATIO`) `startLiveness(pickChallenges(), now)`.
- 표본이 올 때마다, 그리고 `LIVENESS_TICK_MS` 마다 표본 없이 `stepLiveness` 를 호출한다(Review Focus 2).
- `phase`/`index` 가 바뀌면 `onLivenessChange`. `passed` → 기존 `handleCapture`. `failed` → `onLivenessFail` 후 정지.
- 얼굴이 사라지면(기존 `FACE_LOST_MS`, 또는 `ratio < MIN_FACE_RATIO`) 상태를 버리고 `onLivenessChange(undefined)`. 다시 보이면 새로 뽑아 시작한다.
- `active` 가 false 가 되거나 언마운트되면 tick 을 멈추고, 그 뒤로는 `onLivenessChange`/`onLivenessFail`/촬영을 부르지 않는다(Review Focus 4).
- `liveness` 가 켜져 있는데 `sample` 이 한 번도 안 오면(감지기가 분류를 못 줌) 제한 시간 뒤 실패한다. 통과시키지 않는다.

- [ ] **Step 2: Android `FaceCamera.tsx`**

MLKit `Camera` 에 `runClassifications` 를 켜고(`liveness` 일 때만), 가장 큰 얼굴을 골라 `reportFace(ratio, toFaceSample(face, YAW_LEFT_SIGN.android))`.

- [ ] **Step 3: iOS 를 MLKit 감지기로 전환**

스펙 8절의 링크 방법대로 `react-native.config.js` 를 고치고(시뮬레이터에서 빼는 방법을 파일 주석에 남긴다) `pod install` 한 `Podfile.lock` 을 커밋한다. iOS 도 Step 2 와 같은 구현을 쓰게 한다(`YAW_LEFT_SIGN.ios`). 8절에 "네이티브 모듈 없이 최상위 import 가능"이면 `FaceCamera.ios.tsx` 를 지우고 `FaceCamera.tsx` 하나로 합친다. 불가능이면 감지기 모듈을 컴포넌트 안에서 지연 로드하고, 로드에 실패하면 `camera.unavailable` 안내를 보여 준다(검사 없이 촬영하는 경로를 만들지 않는다).

- [ ] **Step 4: 검사**

Run: `yarn lint && yarn prettier && yarn test`
Run: 시뮬레이터 빌드(스펙 8절 명령) → 앱이 뜨고 출근 버튼에서 "카메라를 사용할 수 없습니다" 안내.
Expected: 모두 통과, 크래시 없음.

- [ ] **Step 5: 커밋**

```bash
git add react-native.config.js ios/Podfile.lock src/shared/components/camera
git commit -m "feat: 얼굴 카메라에 지시 판정 연결, iOS 를 MLKit 감지기로 전환"
```

---

### Task 5: 촬영 화면 — 지시 화면(B)과 지시 실패 배너(C)

**Files:**
- Create: `src/domain/attendance/components/LivenessGuide.tsx` — 지시 문구·단계·화살표·타이머 안내선
- Modify: `src/app/punch/capture.tsx`
- Modify: `src/shared/i18n/locales/ko.json`, `en.json`

**Interfaces:**
- Consumes (Task 4): `FaceCamera` 의 `liveness`, `onLivenessChange`, `onLivenessFail`, `LivenessView`. (Task 2) `LIVENESS.STEP_TIMEOUT_MS`.
- Produces: `LivenessGuide({ view, faceVisible, failed }: { view?: LivenessView; faceVisible: boolean; failed: boolean })`.

문구:

| key | ko | en |
| --- | --- | --- |
| `liveness.front` | 정면을 봐 주세요 | Look straight ahead |
| `liveness.left` | 고개를 왼쪽으로 돌려 주세요 | Turn your head to the left |
| `liveness.right` | 고개를 오른쪽으로 돌려 주세요 | Turn your head to the right |
| `liveness.blink` | 눈을 깜박여 주세요 | Blink your eyes |
| `liveness.smile` | 미소를 지어 주세요 | Smile |
| `liveness.step` | {{current}} / {{total}} | {{current}} / {{total}} |
| `liveness.failedTitle` | 지시를 따라 다시 시도해 주세요 | Follow the prompts and try again |
| `liveness.failedBody` | 기록하지 않았습니다. | Nothing was recorded. |

- [ ] **Step 1: `LivenessGuide` 작성** (시안 B)

- `view` 가 없으면(얼굴 대기 중) 지금 화면과 같은 안내선과 기존 `capture.guide` 문구.
- `phase` 가 `neutral`/`front` 면 `liveness.front`, `action` 이면 그 지시의 문구를 위 가운데에 크게. 아래에 `liveness.step`(`index + 1`, `total`).
- `left`/`right` 는 안내선 옆(사용자가 보는 화면 기준 해당 방향)에 화살표 아이콘, `blink`/`smile` 은 문구 옆에 아이콘(`Ionicons`).
- 안내선 테두리가 `view.startedAt` 부터 `LIVENESS.STEP_TIMEOUT_MS` 동안 줄어든다(`react-native-reanimated`, `react-native-svg` 사용 가능). OS "동작 줄이기"가 켜져 있으면 연속 애니메이션 대신 4단계로 끊어 줄인다.
- 문구 영역은 `accessibilityLiveRegion="polite"`.
- `failed` 면 안내선을 오류색으로 바꾸고 타이머를 멈춘다.

- [ ] **Step 2: `capture.tsx` 연결**

- `FaceCamera` 에 `liveness`, `onLivenessChange`, `onLivenessFail` 을 준다. `active` 는 `!captured && !livenessFailed`.
- 기존 안내선·아래 안내 문구 블록을 `LivenessGuide` 로 바꾼다. 취소 버튼, 출근/퇴근 표시, "확인 중" 오버레이, 30초 유휴 시간 초과는 그대로.
- `view.index` 가 늘거나 `front` 가 되면(지시 통과) `expo-haptics` 로 짧은 성공 햅틱.
- 지시 실패 시(시안 C): 카메라 위쪽에 배너(오류 muted 배경 + 오류 글자색 + 경고 아이콘, `liveness.failedTitle` / `liveness.failedBody`, `accessibilityRole="alert"`), 실패음(`usePunchSound().play('failure')`), 기존 `FAILURE_NOTICE_MS`(2000ms) 뒤 `router.back()`. 화면을 나가면 타이머를 정리한다.
- 색은 `src/app/global.css` 의 토큰 클래스를 쓴다. raw hex 를 새로 넣지 않는다(카메라 위 흰 글자 등 기존 화면이 이미 쓰는 것은 예외).

- [ ] **Step 3: 검사**

Run: `yarn lint && yarn prettier && yarn test`
Expected: 통과.

- [ ] **Step 4: 커밋**

```bash
git add src/domain/attendance/components/LivenessGuide.tsx src/app/punch/capture.tsx src/shared/i18n/locales
git commit -m "feat: 출퇴근 촬영 화면에 지시 화면과 지시 실패 배너 추가"
```

---

### Task 6: 실기기 확인, 상수 조정, 브랜치 마무리 전 점검

**Files:**
- Modify(필요 시): `src/utils/liveness.ts` 의 `LIVENESS`, `src/shared/components/camera/constants.ts`

- [ ] **Step 1: 실기기 확인 (사용자와 함께, iOS·Android 각각)**

스펙 7절 항목:

- 지시 4종 각각 통과, 제한 시간 실패, 반대 방향 실패.
- 종이 사진 / 화면 속 정지 사진 / 화면 속 영상(고개 돌리고 웃고 깜박이는 장면 반복 재생)이 모두 거절되는지.
- 지시 도중 취소, 지시 도중 얼굴을 화면 밖으로 뺐다가 다시 들어옴(지시가 새로 시작되는지).
- 두 명이 같이 찍혔을 때 가장 큰 얼굴만 기록되고 나머지는 "기록하지 않음"으로 보이는지.
- 얼굴 등록 화면의 촬영이 전과 같은지(지시 없음).
- light/dark, ko/en, 가로/세로.

- [ ] **Step 2: 상수 조정**

정상 사용자가 무리 없이 통과하지 못하면 `LIVENESS` 값을 조정하고, 바꾼 값에 맞게 `liveness.test.ts` 가 여전히 통과하는지 확인한다(테스트는 `LIVENESS` 를 참조하는 것과 고정 숫자를 쓰는 것이 섞여 있으므로 실패하면 테스트의 숫자도 함께 고친다).

Run: `yarn test`

```bash
git commit -am "fix: 실기기 확인 결과에 맞춰 지시 판정 상수 조정"
```

- [ ] **Step 3: `AGENTS.md` 의 "Before finishing a branch"**

`git diff main...HEAD --name-only` 로 변경된 UI 파일을 나열하고 `better-interface` 스킬을 이 브랜치가 바꾼 화면(촬영 화면, 결과 카드)에 한정해 실행한다. `HIGH` 는 수정 후 lint/prettier/실기기 재확인, 단 UI 모습을 바꾸는 수정은 먼저 사용자에게 묻는다. 나머지는 목록으로 보고만 한다.
