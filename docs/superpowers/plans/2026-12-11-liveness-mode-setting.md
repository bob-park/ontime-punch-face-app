# 본인 확인 방식 설정 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 출퇴근 촬영의 위조 방지 검사를 내 정보 탭에서 TrueDepth / 지시 / 사용 안 함 중 하나로 고르게 하고, PIN 이 있으면 PIN 을 입력해야 바뀌게 한다.

**Architecture:** 저장 값 `depthCheck: boolean` 을 `livenessMode: 'depth' | 'challenge' | 'off'` 하나로 바꾸고 zustand persist `version: 1` + `migrate` 로 옮긴다. 값 해석(옮기기, 깊이 카메라 없을 때 대체)은 `src/utils/livenessMode.ts` 의 순수 함수 두 개가 맡고 촬영 화면과 설정 화면이 같이 쓴다. PIN 확인은 기존 `PinSetupModal` 에 `'verify'` 모드를 더한다. 카메라 쪽(`FaceCamera`, `useFaceTrigger`)은 건드리지 않는다.

**Tech Stack:** Expo / React Native, NativeWind, zustand 5 (persist), react-i18next, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-11-liveness-mode-setting-design.md` (목업: `docs/superpowers/mockups/liveness-mode-setting.html`, 안 C)

## Global Constraints

- 브랜치 `feature/liveness-mode-setting`. 커밋 prefix 는 `docs/agents/workflows/git.md` (`feat` / `refactor` / `test` …), 본문 한국어.
- 값은 정확히 `'depth' | 'challenge' | 'off'`, 기본값 `'challenge'`.
- 옮기기: 버전 0 저장 값의 `depthCheck === true` → `'depth'`, 그 외 → `'challenge'`.
- 저장 값이 `'depth'` 인데 전면 깊이 카메라가 없으면 `'challenge'` 로 동작하고 그렇게 보여 준다. 검사 없이 찍히는 것은 `'off'` 뿐이다.
- PIN 이 설정돼 있으면 PIN 이 맞을 때만 값이 바뀐다(취소·틀림·잠금 중에는 그대로). PIN 이 없으면 즉시 바뀐다. 이미 선택된 값을 누르면 아무 일도 없다.
- `FaceCamera*`, `useFaceTrigger`, `utils/depth.ts`, `utils/liveness.ts` 는 수정하지 않는다.
- 스타일은 Astryx 토큰 클래스(`bg-surface`, `border-accent`, `text-content-secondary` …)와 `dark:` 쌍. 컴포넌트 section 주석(`// state`, `// store`, `// hooks`, `// handle`)은 `docs/agents/conventions/react-sections.md`.
- 문구는 ko/en 둘 다. 설정 이름 "본인 확인 방식" / "Liveness check", 값 이름 "TrueDepth" / "지시"·"Prompts" / "사용 안 함"·"Off".
- 매 task 끝: `yarn test`, `yarn lint`, `npx tsc --noEmit`, `yarn prettier` 가 통과.

## Review Focus

1. 저장소가 비었거나 깨진 값(`undefined`, `null`, 모르는 문자열의 `livenessMode`) → `'challenge'` 로 시작한다. (Task 1 테스트)
2. 저장 값 `'depth'` + 깊이 카메라 없음 → `'challenge'` 로 동작·표시. (Task 1 테스트)
3. 이미 버전 1 인 저장 값은 `migrate` 가 건드리지 않는다(`'off'` 가 `'challenge'` 로 돌아가지 않는다). (Task 1 테스트)
4. PIN 창을 취소하거나 틀리면 값이 그대로다. 잠금 중에는 입력이 막힌다. (Task 3 수동 확인)
5. 깊이 카메라 없는 기기에서 타일이 두 개여도 줄이 한쪽으로 쏠리거나 타일이 지나치게 커지지 않는다(테마 타일과 같은 `max-w`). (Task 3 수동 확인)

---

### Task 1: 값 해석 함수

**Files:**

- Create: `src/utils/livenessMode.ts`
- Test: `src/utils/livenessMode.test.ts`

**Interfaces:**

- Produces:
  - `type LivenessMode = 'depth' | 'challenge' | 'off'`
  - `migrateLivenessMode(persisted: unknown, version: number): unknown` — zustand `migrate` 에 그대로 넘긴다. `version === 0` 이고 `persisted` 가 객체면 `depthCheck` 를 지우고 `livenessMode` 를 넣은 새 객체를 돌려준다. 그 외에는 `persisted` 를 그대로 돌려준다.
  - `resolveLivenessMode(mode: unknown, hasDepthDevice: boolean): LivenessMode` — 실제로 쓸 값. 세 값이 아니면 `'challenge'`, `'depth'` 인데 `hasDepthDevice` 가 false 면 `'challenge'`.

- [ ] **Step 1: 실패하는 테스트 작성** (`src/utils/pin.test.ts` 와 같은 `node:test` + `assert/strict`, `./livenessMode.ts` 로 import)

```ts
test('migrateLivenessMode: 버전 0 의 depthCheck 를 옮긴다', () => {
  assert.deepEqual(migrateLivenessMode({ depthCheck: true, pinFailures: 2 }, 0), {
    livenessMode: 'depth',
    pinFailures: 2,
  });
  assert.deepEqual(migrateLivenessMode({ depthCheck: false }, 0), { livenessMode: 'challenge' });
  assert.deepEqual(migrateLivenessMode({}, 0), { livenessMode: 'challenge' });
});

test('migrateLivenessMode: 버전 1 이나 객체가 아닌 값은 그대로', () => {
  assert.deepEqual(migrateLivenessMode({ livenessMode: 'off' }, 1), { livenessMode: 'off' });
  assert.equal(migrateLivenessMode(undefined, 0), undefined);
  assert.equal(migrateLivenessMode(null, 0), null);
});

test('resolveLivenessMode: 깊이 카메라가 없으면 depth 는 challenge', () => {
  assert.equal(resolveLivenessMode('depth', true), 'depth');
  assert.equal(resolveLivenessMode('depth', false), 'challenge');
  assert.equal(resolveLivenessMode('challenge', true), 'challenge');
  assert.equal(resolveLivenessMode('off', true), 'off');
  assert.equal(resolveLivenessMode('off', false), 'off');
});

test('resolveLivenessMode: 모르는 값은 challenge', () => {
  for (const mode of [undefined, null, '', 'OFF', true, 0]) {
    assert.equal(resolveLivenessMode(mode, true), 'challenge', JSON.stringify(mode));
  }
});
```

- [ ] **Step 2: 실패 확인** — Run: `yarn test` → `livenessMode.test.ts` 가 모듈 없음으로 FAIL.
- [ ] **Step 3: `src/utils/livenessMode.ts` 에 위 타입과 두 함수 구현.**
- [ ] **Step 4: 통과 확인** — Run: `yarn test` → 전부 PASS.
- [ ] **Step 5: Commit** — `feat: 본인 확인 방식 값 해석과 저장 값 옮기기 함수 추가`

---

### Task 2: PIN 창에 확인 모드

**Files:**

- Modify: `src/domain/pin/components/PinSetupModal.tsx`

**Interfaces:**

- Produces: `PinSetupMode = 'set' | 'change' | 'remove' | 'verify'`, props `{ mode; onClose: () => void; onVerified?: () => void }`.
  `'verify'` 는 `'remove'` 처럼 `current` 단계 하나뿐이고, `check(entered)` 가 맞으면 `onVerified?.()` 다음 `onClose()` 를 부른다. PIN 은 바꾸지 않는다. 틀림·잠금·취소 동작은 기존 `current` 단계 그대로.

- [ ] **Step 1: `'verify'` 모드와 `onVerified` 추가.** 파일 머리 JSDoc 에 "확인(현재 PIN)" 을 덧붙인다. 제목은 기존 `pin.currentTitle` 을 쓴다.
- [ ] **Step 2: 확인** — Run: `npx tsc --noEmit && yarn lint` → 오류 없음. 기존 호출부(`profile/index.tsx` 의 set/change/remove)는 수정 없이 그대로 컴파일된다.
- [ ] **Step 3: Commit** — `feat: PIN 창에 확인만 하는 모드 추가`

---

### Task 3: 저장 값 교체, 촬영 분기, 설정 타일

`depthCheck` 를 지우면 촬영 화면과 설정 화면이 함께 깨지므로 한 task 로 묶는다.

**Files:**

- Modify: `src/domain/attendance/store/attendance.state.ts`, `src/domain/attendance/store/slice.ts`
- Modify: `src/shared/store/rootStore.ts`
- Modify: `src/app/punch/capture.tsx`
- Modify: `src/app/(tabs)/profile/index.tsx`
- Modify: `src/shared/i18n/locales/ko.json`, `src/shared/i18n/locales/en.json`

**Interfaces:**

- Consumes: Task 1 의 `LivenessMode`, `migrateLivenessMode`, `resolveLivenessMode`; Task 2 의 `PinSetupModal` `mode="verify"` + `onVerified`.
- Produces: store `livenessMode: LivenessMode`, `setLivenessMode: (mode: LivenessMode) => void` (action type `'attendance/setLivenessMode'`).

- [ ] **Step 1: 저장.** `AttendanceState` 와 slice 에서 `depthCheck` / `setDepthCheck` 를 `livenessMode`(초기값 `'challenge'`) / `setLivenessMode` 로 바꾼다. `rootStore.ts` 의 `partialize` (반환 타입 포함)에서 `depthCheck` 를 `livenessMode` 로 바꾸고 persist 옵션에 `version: 1`, `migrate: migrateLivenessMode` 를 넣는다(`migrate` 의 반환 타입이 맞지 않으면 그 자리에서만 partialize 반환 타입으로 단언한다).

- [ ] **Step 2: 촬영 화면** (`capture.tsx`). `depthCheck` 를 읽던 자리를 아래로 바꾸고 `FaceCamera` 에 넘긴다. 그 밖의 JSX 는 그대로 둔다(`'off'` 에서는 `onLivenessChange` 가 불리지 않아 `LivenessGuide` 가 안내선만 그린다).

```ts
// 저장된 설정이 depth 여도 전면 깊이 카메라가 없으면 지시로 돌아간다
const mode = resolveLivenessMode(livenessMode, !!depthDevice);
// <FaceCamera depth={mode === 'depth'} liveness={mode === 'challenge'} … />
```

- [ ] **Step 3: 문구.** 두 로캘에서 `profile.depthCheck`, `profile.depthCheckDesc` 를 지우고 아래를 넣는다.

| key                             | ko                                                                   | en                                                                         |
| ------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `profile.liveness`              | 본인 확인 방식                                                       | Liveness check                                                             |
| `profile.livenessPin`           | PIN 필요                                                             | PIN required                                                               |
| `profile.livenessDepth`         | TrueDepth                                                            | TrueDepth                                                                  |
| `profile.livenessChallenge`     | 지시                                                                 | Prompts                                                                    |
| `profile.livenessOff`           | 사용 안 함                                                           | Off                                                                        |
| `profile.livenessDepthDesc`     | 깊이 센서로 실제 얼굴인지 판정합니다. 지시는 없습니다.               | Checks for a real face with the depth sensor. No prompts.                  |
| `profile.livenessChallengeDesc` | 고개 돌리기·눈 깜박임·미소 지시를 따라야 촬영합니다.                 | Takes the photo after head-turn, blink and smile prompts.                  |
| `profile.livenessOffDesc`       | 확인 없이 얼굴이 보이면 바로 촬영합니다. 사진이나 화면도 통과합니다. | Takes the photo as soon as a face is visible. Photos and screens pass too. |

- [ ] **Step 4: 설정 카드** (`profile/index.tsx`). `{depthDevice && <Pressable …switch…>}` 블록과 이제 안 쓰는 `Switch` import, `SWITCH_LIGHT` / `SWITCH_DARK`, `switchColors`, `Pressable` import(다른 곳에서 안 쓰면)를 지우고 같은 자리에 카드를 넣는다. 깊이 카메라가 없어도 카드는 항상 보인다.
  - 카드: 테마 카드와 같은 틀(`bg-surface dark:bg-surface-dark rounded-container gap-3 p-5`).
  - 머리줄: 왼쪽 `t('profile.liveness')` (테마 카드 제목과 같은 글자 스타일). `pin` 이 있으면 오른쪽에 Ionicons `lock-closed-outline`(16) + `t('profile.livenessPin')` 을 `text-content-secondary` 로.
  - 타일 줄: 테마 타일 줄과 같은 구조·클래스(`flex-row justify-center gap-3`, `accessibilityRole="radiogroup"`, 타일 `max-w-32 flex-1 items-center gap-2`, 선택 시 `-translate-y-0.5`, 상자 `rounded-element aspect-[74/48] max-h-20 w-full border-2` + 선택 `border-accent` / 비선택 `border-divider`, 라벨 글자 스타일도 같게). 상자 안은 `ThemePreview` 대신 `bg-body dark:bg-body-dark` 위에 가운데 Ionicons 28pt: `depth` = `layers-outline`, `challenge` = `happy-outline`, `off` = `ban-outline`. 아이콘 색은 선택 시 본문 글자색, 비선택 시 보조 글자색(`colorScheme` 으로 고른 hex, 이 파일의 `LIGHT`/`DARK` 상수 방식).
  - 선택지: `depthDevice` 가 있으면 `depth, challenge, off`, 없으면 `challenge, off`. 선택 표시는 `resolveLivenessMode(livenessMode, !!depthDevice)` 기준.
  - 각 타일: `accessibilityRole="radio"`, `accessibilityState={{ selected }}`, `accessibilityLabel` = 값 이름, `accessibilityHint` = 그 값의 설명.
  - 타일 아래: 선택된 값의 설명 한 줄(`text-content-secondary dark:text-content-secondary-dark text-sm`, `lineBreakStrategyIOS="hangul-word"`, `textBreakStrategy="balanced"`).
  - 누를 때: 선택된 값이면 아무것도 안 한다. `pin` 이 없으면 `setLivenessMode(key)`. 있으면 `pendingMode` state 에 담고 `<PinSetupModal mode="verify" onVerified={() => setLivenessMode(pendingMode)} onClose={() => setPendingMode(undefined)} />` 를 띄운다.

- [ ] **Step 5: 자동 확인** — Run: `yarn test && npx tsc --noEmit && yarn lint && yarn prettier` → 전부 통과. `grep -rn "depthCheck" src` → `src/utils/livenessMode*.ts` 에서만 나온다.

- [ ] **Step 6: 시뮬레이터 확인(설정 화면)** — iPad 시뮬레이터(깊이 카메라 없음)에서 내 정보 탭: 타일 두 개("지시" 선택), light/dark, ko/en, 가로/세로. PIN 없이 "사용 안 함" 을 누르면 바로 바뀌고 설명이 바뀐다. PIN 을 설정한 뒤: 자물쇠 표시가 보이고, 다른 타일을 누르면 PIN 창 → 취소하면 그대로, 틀리면 "PIN 이 맞지 않습니다" 와 함께 그대로, 맞으면 바뀐다. 앱을 다시 켜도 값이 남는다.

- [ ] **Step 7: 실기기 확인 요청** — 촬영 동작은 시뮬레이터에 카메라가 없어 확인할 수 없다. 사용자에게 다음을 부탁하고 결과를 기다리지 않고 보고에 "미확인"으로 적는다: 깊이 있는 iPad Pro 에서 세 값 각각(TrueDepth = 지시 없이 깊이 판정, 지시 = 지시 통과 후 촬영, 사용 안 함 = 안내선만 보이고 0.5초 뒤 촬영), 업데이트 전에 TrueDepth 를 켜 둔 기기가 업데이트 뒤에도 TrueDepth 인지.

- [ ] **Step 8: Commit** — `feat: 출퇴근 본인 확인 방식을 TrueDepth·지시·사용 안 함 중에서 고르는 설정 추가`

---

## 끝난 뒤

`AGENTS.md` 의 "Before finishing a branch": 이 브랜치가 바꾼 UI 파일(`profile/index.tsx`, `capture.tsx`, `PinSetupModal.tsx`, 로캘 두 개)을 범위로 `better-interface` 스킬을 돌리고 `HIGH` 만 고친다. 그 뒤 `finishing-a-development-branch`.
