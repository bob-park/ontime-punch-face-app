# 출퇴근 위조 방지 2단계 (깊이 판정) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 전면 깊이 카메라가 있는 iOS 기기에서 설정을 켜면, 지시 대신 깊이 프레임으로 실제 얼굴인지 판정한 뒤에만 촬영·기록하고, 평면(사진·화면)이면 도용 경고를 띄운다.

**Architecture:** 판정은 카메라와 분리된 순수 함수(`src/utils/depth.ts`)로 두고 `node --test` 로 검증한다. 깊이 모드의 카메라는 `true-depth` 장치에 사진 출력과 깊이 출력을 함께 붙이고, 기존 자동 촬영 조건(얼굴 0.5초 유지)이 되면 `useFaceTrigger` 가 촬영 전에 `verify()` 를 부른다. `verify()` 는 그 순간의 얼굴 상자를 카메라 좌표로 바꿔 깊이 워클릿에 넘기고, 다음 깊이 프레임의 판정을 돌려준다. 설정값은 기존 Zustand persist 에 한 항목으로 둔다.

**Tech Stack:** Expo SDK 58 / React Native 0.88, `react-native-vision-camera` 5.2.5 (`useDepthOutput`), `react-native-vision-camera-worklets` 5.2.5 (이미 설치·커밋됨), `react-native-worklets` 0.13 (`scheduleOnRN`), `react-native-vision-camera-face-detector` 2.1.0, Zustand persist, NativeWind, i18next, `node --test`.

**Spec:** [`docs/superpowers/specs/2026-12-10-punch-anti-spoofing-design.md`](../specs/2026-12-10-punch-anti-spoofing-design.md) — 5.1, 5.3, 5.5 의 거절 경고·설정, 9절(스파이크 2 결과). 구현 전에 5.3 과 9절을 반드시 읽는다.

## Global Constraints

- 브랜치 `feature/punch-anti-spoofing` 에서 이어서 작업한다. 커밋 prefix 는 `docs/agents/workflows/git.md`. push 하지 않는다.
- 판정이 실패·오류·판정 불가·시간 초과일 때 통과로 처리하지 않는다(fail closed). 사진은 `'live'` 판정 뒤에만 찍는다.
- 깊이 모드는 **설정이 켜져 있고 전면 깊이 장치가 있을 때만**. 그 외에는 1단계의 지시 방식 그대로(코드 경로도 그대로).
- 얼굴 등록 화면(`src/app/face-capture.tsx`)의 동작은 바뀌지 않는다.
- `Depth.convertCameraPointToDepthPoint` 는 쓰지 않는다(9절: 회전을 잘못 다룬다). 깊이 픽셀은 `(camera.x × width, camera.y × height)`.
- 판정 상수(한 곳, `src/utils/depth.ts` 의 `DEPTH`): 얼굴 상자 안쪽 `0.6`, 유효 점 최소 비율 `0.8`, 깊이 범위 상한 `0.15`m, 평면 굴곡 `0.005`m 미만, 굴곡 상한 `0.04`m, 최소 점 수 `30`, 판정 대기 `1000`ms.
- 감지기 `<Camera>` 를 그리는 컴포넌트(`DetectorCameraView`)는 지금처럼 memo + 참조가 바뀌지 않는 props 만 받는다. `outputs` 배열도 `useMemo` 로 고정한다.
- `Depth` 와 변환한 `Depth` 는 워클릿 안에서 반드시 `dispose()` 한다(안 하면 카메라 파이프라인이 멈춘다).
- iOS 시뮬레이터 빌드(`NO_MLKIT=1`)가 계속 되어야 한다. 깊이 장치가 없는 기기에서는 `useDepthOutput` 을 부르지 않는다.
- 문구는 `ko.json`, `en.json` 둘 다. light/dark 모두 확인. 시안: 거절 경고 C, 설정 줄 — `docs/superpowers/mockups/anti-spoofing.html`.
- 코드 규칙은 `AGENTS.md` 와 `docs/agents/` (섹션 주석, 경로 alias `@/`, `src/utils` 테스트는 `.ts` 확장자 import). 색상은 토큰을 쓰고, RN `Switch`·아이콘처럼 hex 가 필요한 곳은 `docs/design/astryx-design.md` 의 값을 쓴다.
- `.env` 등 secret 파일은 수정하지 않는다.

## Review Focus

1. **깊이 프레임이 오지 않음**(출력이 멈춤, 권한·세션 문제): `verify()` 는 1000ms 뒤 `'unknown'` 이어야 하고 촬영하지 않아야 한다. → Task 3 구현 항목, Task 5 확인.
2. **평면 맞춤이 계산 불가**(모든 점이 같은 값, 한 줄로 늘어선 상자 → 행렬식 0, NaN): `'live'` 가 되면 안 된다. → Task 1 테스트.
3. **얼굴이 화면 가장자리**(상자가 깊이 프레임 밖으로 나감): 프레임 안으로 자르고, 남은 점이 30개 미만이면 `'unknown'`. → Task 1 테스트.
4. **저장된 설정은 켜짐인데 깊이 장치가 없는 기기**(다른 기기로 복원, Android): 지시 방식으로 동작하고 설정 줄은 보이지 않아야 한다. → Task 2·4 구현 항목.
5. **판정 대기 중 화면을 나감**(취소, 30초 초과): 촬영·경고음·배너가 나오지 않아야 한다. → Task 3 구현 항목, Task 5 확인.

---

### Task 1: 깊이 판정 순수 함수

**Files:**

- Create: `src/utils/depth.ts`
- Test: `src/utils/depth.test.ts`

**Interfaces:**

- Produces:
  - `DEPTH` — Global Constraints 의 상수: `{ FACE_INNER: 0.6, MIN_VALID_RATIO: 0.8, MAX_RANGE_M: 0.15, FLAT_RMS_M: 0.005, MAX_RMS_M: 0.04, MIN_POINTS: 30, VERIFY_TIMEOUT_MS: 1000 }`
  - `type DepthVerdict = 'live' | 'flat' | 'unknown'`
  - `interface DepthBox { x0: number; y0: number; x1: number; y1: number }` — 깊이 픽셀, `x1`/`y1` 은 포함하지 않는 끝
  - `depthBoxFromCamera(points: { x: number; y: number }[], width: number, height: number): DepthBox` — 카메라 좌표(0~1) 점들을 감싸는 상자. `(x × width, y × height)` 를 반올림하고 `0..width`, `0..height` 로 자른다
  - `measureDepth(data: ArrayLike<number>, stride: number, box: DepthBox): { points: number; validRatio: number; rangeM: number; rmsM: number }` — 유효 점(유한, 0 초과) 수와 비율, 상위 10% − 하위 10% 값, 최소제곱 평면 `z = a·x + b·y + c` 의 RMS 잔차. 유효 점이 없으면 `rangeM`, `rmsM` 은 `NaN`
  - `judgeDepth(data: ArrayLike<number>, stride: number, box: DepthBox): DepthVerdict` — 스펙 5.3 의 순서대로 판정
- 세 함수는 깊이 워클릿 안에서 불린다. 각 함수 본문 첫 줄에 `'worklet';` 을 두고, 다른 모듈을 import 하지 않는다(`node --test` 에서는 그냥 문자열이다).

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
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
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/utils/depth.test.ts`
Expected: FAIL (`depth.ts` 없음)

- [ ] **Step 3: `src/utils/depth.ts` 구현**

판정 순서(스펙 5.3): 점 수 `< MIN_POINTS` → `'unknown'` · `validRatio < MIN_VALID_RATIO` → `'unknown'` · `rangeM > MAX_RANGE_M` → `'unknown'` · `rmsM` 이 유한하지 않음 → `'unknown'` · `rmsM < FLAT_RMS_M` → `'flat'` · `rmsM > MAX_RMS_M` → `'unknown'` · 그 외 `'live'`.
평면 맞춤은 상자 중심을 원점으로 한 3x3 정규방정식을 푼다. 행렬식이 0(또는 유한하지 않음)이면 `rmsM` 은 `NaN`.
상자 전체를 1픽셀 간격으로 읽는다(160x90 프레임이라 최대 14,400점).

- [ ] **Step 4: 통과 확인**

Run: `node --test src/utils/depth.test.ts` → PASS, 이어서 `yarn test` → 전부 PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/depth.ts src/utils/depth.test.ts
git commit -m "feat: 깊이 프레임으로 실제 얼굴과 평면을 가리는 판정 함수 추가"
```

---

### Task 2: 깊이 설정값과 프로필 설정 줄

**Files:**

- Modify: `src/domain/attendance/store/attendance.state.ts`, `src/domain/attendance/store/slice.ts`, `src/shared/store/rootStore.ts` (`partialize` 와 그 반환 타입)
- Create: `src/shared/components/camera/useFrontDepthDevice.ts`
- Modify: `src/app/(tabs)/profile/index.tsx`, `src/shared/i18n/locales/ko.json`, `en.json`

**Interfaces:**

- Produces:
  - 스토어: `depthCheck: boolean`(기본 `false`), `setDepthCheck(enabled: boolean): void`. persist 대상. 액션 이름·devtools type 은 `docs/agents/libs/zustand-slice.md` 규칙대로.
  - `useFrontDepthDevice(): CameraDevice | undefined` — `useCameraDevices()` 에서 `position === 'front'` 이고 `mediaTypes` 에 `'depth'` 가 있는 첫 장치. `Platform.OS !== 'ios'` 면 항상 `undefined`.
  - 문구 키 `profile.depthCheck`, `profile.depthCheckDesc`.

- [ ] **Step 1: 스토어 항목과 persist 추가**

기존에 저장된 값에 `depthCheck` 가 없으면 기본값 `false` 가 쓰여야 한다(zustand persist 의 기본 얕은 병합으로 충분하다).

- [ ] **Step 2: `useFrontDepthDevice` 작성**

- [ ] **Step 3: 프로필 설정 줄**

PIN 설정 카드와 앱 버전 카드 사이에 같은 카드 모양으로 한 줄: 왼쪽에 제목·설명, 오른쪽에 RN `Switch`.

- `useFrontDepthDevice()` 가 `undefined` 면 줄 자체를 그리지 않는다.
- `Switch` 에 `accessibilityLabel`(제목)을 주고, 켜고 끌 때 `setDepthCheck` 만 부른다.
- 문구:

| 키                       | ko                                                                     | en                                                                         |
| ------------------------ | ---------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `profile.depthCheck`     | 깊이 센서로 위조 방지                                                  | Anti-spoofing with depth sensor                                            |
| `profile.depthCheckDesc` | 켜면 지시 없이 깊이로 판정합니다. 끄면 고개·눈·미소 지시를 사용합니다. | On: checks depth with no prompts. Off: uses head, blink and smile prompts. |

- [ ] **Step 4: 점검**

Run: `yarn lint` (오류 0), `npx tsc --noEmit` (오류 없음), `yarn test` (전부 PASS), 바꾼 파일만 `npx prettier --write`.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: 프로필에 깊이 센서 위조 방지 설정 추가"
```

---

### Task 3: 깊이 모드 카메라

**Files:**

- Modify: `src/shared/components/camera/FaceCamera.types.ts`, `FaceCamera.tsx`, `useFaceTrigger.tsx`, `CameraGate.tsx`
- Create: `src/shared/components/camera/useDepthVerify.ts`

**Interfaces:**

- Consumes: Task 1 의 `DEPTH`, `DepthVerdict`, `depthBoxFromCamera`, `judgeDepth`; Task 2 의 `useFrontDepthDevice`.
- Produces (`FaceCameraProps` 에 추가):
  - `depth?: boolean` — `true` 면 깊이 모드. `liveness` 와 함께 주지 않는다(둘 다 오면 `depth` 가 우선하고 지시는 하지 않는다).
  - `onDepthReject?: (verdict: 'flat' | 'unknown') => void` — 판정이 `'live'` 가 아닐 때 한 번. 그 뒤로는 `active` 가 false→true 로 바뀌기 전까지 다시 판정·촬영하지 않는다(지시 실패와 같은 규칙).

- [ ] **Step 1: `useFaceTrigger` 에 촬영 전 확인 추가**

`FaceTriggerProps` 에 `verify?: () => Promise<DepthVerdict>` 와 `onDepthReject?` 를 추가한다. 얼굴 유지로 촬영이 결정되는 경로(`handleFaceRatio` → `handleCapture`)에서만, `takePhoto()` 전에:

- `verify` 가 있으면 기다린다. 결과가 `'live'` 가 아니거나 `verify` 가 던지면(이때는 `'unknown'`) 촬영하지 않고 `onDepthReject` 를 부른다. `capturedRef` 는 그대로 두어 다시 시작하지 않는다.
- 기다리는 사이 화면을 나갔거나 `active` 가 false 가 됐으면(`mountedRef`, `activeRef`) 촬영도 `onDepthReject` 도 하지 않는다.
- `verify` 가 없으면 지금과 완전히 같다. 지시 경로(`handleLivenessStep` 의 `passed`)는 건드리지 않는다.

- [ ] **Step 2: `useDepthVerify` 작성**

```ts
export default function useDepthVerify(cameraRef: RefObject<CameraRef | null>): {
  depthOutput: CameraDepthFrameOutput;
  reportBox: (box: { x: number; y: number; width: number; height: number } | undefined) => void;
  verify: () => Promise<DepthVerdict>;
};
```

- `reportBox`: 가장 큰 얼굴의 화면 좌표 상자를 ref 에만 둔다(렌더 없음).
- `verify()`:
  1. 상자나 `cameraRef.current` 가 없으면 `'unknown'`.
  2. 상자 안쪽 `DEPTH.FACE_INNER` 의 네 꼭짓점을 `cameraRef.current.convertViewPointToCameraPoint` 로 바꾼다.
  3. `{ id, corners }` 를 state 에 넣어 `onDepth` 워클릿이 새 값을 캡처하게 하고, 결과를 기다리는 Promise 를 돌려준다.
  4. `DEPTH.VERIFY_TIMEOUT_MS` 안에 결과가 없으면 `'unknown'`. 끝나면(결과든 시간 초과든) state 를 비운다. 언마운트 시 타이머를 정리하고 대기 중인 Promise 는 `'unknown'` 으로 끝낸다.
- `useDepthOutput({ enableFiltering: false, onDepth })` 의 `onDepth` 는 `useCallback` 으로 만들고 첫 줄이 `'worklet'`:
  - 요청이 없으면 `raw.dispose()` 후 끝.
  - `raw.pixelFormat` 이 `'depth-32-bit'` 가 아니고 `availableDepthPixelFormats` 에 있으면 `convert('depth-32-bit')`. 변환할 수 없으면 `'unknown'`.
  - `depthBoxFromCamera(corners, depth.width, depth.height)` → `judgeDepth(new Float32Array(depth.getDepthData()), depth.bytesPerRow / 4 || depth.width, box)`.
  - 예외는 잡아 `'unknown'`. 변환본과 `raw` 를 모두 `dispose()`.
  - `scheduleOnRN(handleVerdict, id, verdict)`. `handleVerdict` 는 대기 중인 `id` 와 다르면 무시한다(같은 요청으로 여러 프레임이 보고될 수 있다).
  - `__DEV__` 일 때 `measureDepth` 값을 `console.log` 로 남겨도 된다(실기기에서 상수를 조정할 때 쓴다).

- [ ] **Step 3: `CameraGate` 와 `FaceCamera`**

- `CameraGate` 에 `depth?: boolean` 을 추가한다. `true` 면 `useFrontDepthDevice()` 의 장치를, 아니면 지금처럼 `useCameraDevice('front')` 를 넘긴다. 깊이 장치가 없으면 지금의 "카메라 없음" 안내가 그대로 나온다(호출하는 쪽이 장치가 있을 때만 `depth` 를 준다 — Task 4).
- `DetectorCameraView` 가 `cameraRef` 와 `outputs` 를 props 로 받게 한다. `outputs` 는 호출하는 쪽에서 `useMemo` 로 고정한다.
- `DetectorFaceCamera` 는 지금처럼 `[photoOutput]` 만 쓴다(동작 변화 없음). 새 컴포넌트 `DepthFaceCamera` 는 `useDepthVerify` 를 쓰고 `[photoOutput, depthOutput]` 을 넘기며, `useFaceTrigger` 에 `verify` 와 `onDepthReject` 를 준다. 두 컴포넌트가 겹치는 부분(감지 콜백, 레이아웃, "카메라 없음" 표시)은 한 곳에 두고 복붙하지 않는다.
- 깊이 모드에서는 가장 큰 얼굴을 **넓이**로 고르고(서버와 같다), 매 프레임 `reportBox(face.bounds)` 를 부른다. 얼굴이 없으면 `reportBox(undefined)`. `runClassifications`·`trackingEnabled` 는 켜지 않는다.
- `FaceCamera` 는 `props.depth` 면 `<CameraGate depth>` + `DepthFaceCamera`, 아니면 지금 그대로.
- `useDepthOutput` 은 `DepthFaceCamera` 안에서만 불린다(깊이 장치가 없는 기기·시뮬레이터에서는 실행되지 않는다).

- [ ] **Step 4: 점검**

Run: `yarn lint` (오류 0), `npx tsc --noEmit`, `yarn test`, 바꾼 파일만 `npx prettier --write`.
기기 없이는 깊이 경로를 실행할 수 없다. 보고서에 "기기에서만 확인되는 것"을 적는다.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: 깊이 카메라로 촬영 전 실제 얼굴 여부를 확인하는 깊이 모드 추가"
```

---

### Task 4: 촬영 화면 — 모드 선택과 거절 배너

**Files:**

- Create: `src/domain/attendance/components/CaptureRejectBanner.tsx`
- Modify: `src/app/punch/capture.tsx`, `src/shared/i18n/locales/ko.json`, `en.json`

**Interfaces:**

- Consumes: Task 2 의 `depthCheck`, `useFrontDepthDevice`; Task 3 의 `depth`, `onDepthReject`.
- Produces: `CaptureRejectBanner({ title, body }: Readonly<{ title: string; body: string }>)` — 지금 `capture.tsx` 안에 있는 지시 실패 배너 마크업(불투명 바탕 + error-muted, 경고 아이콘, `accessibilityRole="alert"`, live region)을 그대로 옮긴 것.

- [ ] **Step 1: 배너 컴포넌트로 추출**

지시 실패 배너의 모습이 바뀌지 않아야 한다(같은 클래스, 같은 아이콘 색).

- [ ] **Step 2: 모드 선택과 거절 처리**

- `const useDepth = depthCheck && !!useFrontDepthDevice();` — 이 값으로 `<FaceCamera>` 에 `depth` 또는 `liveness` 중 하나만 준다. 깊이 모드에서는 `LivenessGuide` 에 지시가 없으므로 지금의 얼굴 안내선만 보인다(스펙 5.5).
- `onDepthReject(verdict)`: 거절 상태를 저장한다. 그 상태에서는 지시 실패와 똑같이 `active` 를 false 로, 30초 타이머를 멈추고, `play('failure')`, iOS 는 제목을 `announceForAccessibility`, `FAILURE_NOTICE_MS` 뒤 `router.back()`.
- 배너 문구:

| 경우        | 제목 키              | ko                                       | en                                                  |
| ----------- | -------------------- | ---------------------------------------- | --------------------------------------------------- |
| `'flat'`    | `depth.spoofTitle`   | 사진이나 화면으로는 출퇴근할 수 없습니다 | Photos and screens can't be used to clock in or out |
| `'flat'`    | `depth.spoofBody`    | 기록하지 않았습니다.                     | Nothing was recorded.                               |
| `'unknown'` | `depth.unknownTitle` | 얼굴을 확인하지 못했습니다               | Couldn't verify your face                           |
| `'unknown'` | `depth.unknownBody`  | 화면 가운데에서 다시 시도해 주세요.      | Please try again in the centre of the screen.       |

- 지시 실패·깊이 거절이 한 가지 "거절" 상태로 합쳐져 같은 effect 를 타게 정리한다(같은 코드를 두 벌 두지 않는다).

- [ ] **Step 3: 점검**

Run: `yarn lint` (오류 0), `npx tsc --noEmit`, `yarn test`, 바꾼 파일만 `npx prettier --write`.

- [ ] **Step 4: Commit**

```bash
git commit -m "feat: 출퇴근 촬영 화면에 깊이 모드와 도용 경고 배너 추가"
```

---

### Task 5: 실기기 확인 (사용자 확인 필요) 과 마무리

**Files:**

- Modify(필요할 때만): `src/utils/depth.ts` 의 상수, 스펙 9절

- [ ] **Step 1: iPhone(Face ID) 빌드·설치**

`cd ios && pod install` 후 `npx expo run:ios --device` (MLKit 포함).

- [ ] **Step 2: 사용자 확인 항목**

1. 프로필에 설정 줄이 보이고, 앱을 다시 켜도 값이 유지된다.
2. 설정 끔: 1단계 지시 방식 그대로.
3. 설정 켬: 지시 없이, 얼굴을 0.5초 유지하면 판정 후 촬영·기록된다. 판정이 체감상 늦지 않다.
4. 설정 켬 + 다른 기기 화면 속 얼굴: 도용 경고 배너 + 실패음, 2초 뒤 홈. 기록되지 않는다.
5. 설정 켬 + 종이 사진: 기록되지 않는다(도용 경고 또는 "확인하지 못했습니다").
6. 설정 켬 + 실제 얼굴을 화면 구석·멀리·가까이: 잘못 거절되는 빈도. 잦으면 `DEPTH` 상수를 조정하고 값을 스펙 9절에 적는다.
7. 판정 중 취소 버튼: 촬영·배너·소리 없음.
8. 얼굴 등록 화면: 이전과 같다.
9. 라이트/다크, 한국어/영어에서 배너와 설정 줄.

- [ ] **Step 3: 시뮬레이터**

`NO_MLKIT=1` 로 pod install 후 시뮬레이터 빌드가 되고, 앱이 빨간 화면 없이 뜨며, 프로필에 설정 줄이 **보이지 않는지** 확인한다.

- [ ] **Step 4: 브랜치 마무리**

브랜치 전체 코드 리뷰 뒤 `AGENTS.md` 의 "Before finishing a branch"(`better-interface`, HIGH 수정)를 수행하고 `finishing-a-development-branch` 로 넘어간다.
