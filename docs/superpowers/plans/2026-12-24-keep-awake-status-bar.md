# 항상 켜짐 설정 · 상단 바 테마 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 설정에서 "항상 켜짐" 을 켜고 끌 수 있게 하고, 상단 바 색이 앱 테마를 따르게 한다.

**Architecture:** `keepAwake` 를 기존 theme slice 에 두고 저장한다. 루트 레이아웃은 값이 켜짐일 때만 `useKeepAwake()` 를 부르는 빈 컴포넌트를 렌더한다. 상단 바는 keyflow-talk-mobile-app 방식대로 루트 `Stack` 의 `statusBarStyle`(iOS)과 `<StatusBar>`(Android)에 같은 테마 값을 준다.

**Tech Stack:** Expo SDK 58, expo-router, expo-keep-awake, expo-status-bar, zustand persist, NativeWind 5

**Spec:** `docs/superpowers/specs/2026-12-24-keep-awake-status-bar-design.md`

## Global Constraints

- 브랜치는 `feature/keep-awake-status-bar`. 새 의존성을 추가하지 않는다.
- 기본값은 켜짐. 저장된 값이 없는 기존 기기도 켜짐으로 동작한다. PIN 을 요구하지 않는다.
- 새 문구는 ko/en 둘 다 넣는다. 색은 Astryx 토큰 값만 쓴다.
- 커밋 prefix 와 섹션 주석 순서는 `docs/agents/` 를 따른다.
- 작업마다 `npx tsc --noEmit`, `yarn lint`, `yarn test` 통과, `yarn prettier` 후 의도하지 않은 diff 없음.
- 화면 컴포넌트 테스트 도구가 없다(`yarn test` 는 `src/utils` 순수 함수만 돈다). 이번 변경에는 새 순수 함수가 없으므로 테스트를 새로 만들지 않고 시뮬레이터/기기로 확인한다.

## Review Focus

자동 테스트로 잡을 수 없어, 각 줄을 담당 작업의 확인 단계에 넣었다.

1. 이미 쓰던 기기에서 업데이트(저장 값에 `keepAwake` 없음) → 켜짐이고 테마·PIN·본인 확인 방식은 그대로다. (Task 1)
2. 끈 뒤 앱을 완전히 종료하고 다시 실행 → 꺼짐이 유지된다. (Task 1)
3. 얼굴 촬영 → 사진 확인 → 다시 찍기 → 상단 바가 흰색 → 테마 색 → 흰색으로 바뀐다. (Task 2)
4. 라이트에서 촬영 화면을 닫고 나옴 → 상단 바가 다시 검은색이다. (Task 2)
5. 테마가 "시스템" 일 때 기기 테마를 바꿈 → 앱을 다시 켜지 않아도 상단 바가 따라 바뀐다. (Task 2)

---

### Task 1: 항상 켜짐 설정

**Files:**

- Modify: `src/domain/theme/store/theme.state.ts`, `src/domain/theme/store/slice.ts`
- Modify: `src/shared/store/rootStore.ts` (`partialize`)
- Modify: `src/app/_layout.tsx` (`RootLayout`)
- Modify: `src/app/(tabs)/profile/index.tsx` ("화면 테마" 카드와 PIN 카드 사이)
- Modify: `src/shared/i18n/locales/ko.json`, `src/shared/i18n/locales/en.json` (`profile`)

**Interfaces:**

- Produces: `ThemeState` 의 `keepAwake: boolean`, `setKeepAwake: (keepAwake: boolean) => void`

- [ ] **Step 1: 준비.** `node_modules` 가 없다. `yarn install --immutable` 후 `npx tsc --noEmit`, `yarn lint`, `yarn test` 를 돌려 변경 전 상태를 기록한다. 이때 이미 실패하는 항목이 있으면 고치지 말고 보고한다.

- [ ] **Step 2: store.** `keepAwake` 초깃값은 `true`, action type 은 `theme/setKeepAwake`. `partialize` 의 반환 타입에 `keepAwake: boolean`, 반환 값에 `keepAwake: state.keepAwake` 를 추가한다. persist 가 없는 키를 초깃값으로 채우므로 `version` 과 `migrate` 는 건드리지 않는다.

- [ ] **Step 3: 루트 레이아웃.** hook 은 조건부로 부를 수 없으므로 `useKeepAwake()` 를 부르고 `null` 을 반환하는 `KeepAwake` 컴포넌트를 `_layout.tsx` 안에 둔다. `RootLayout` 의 `useKeepAwake()` 를 지우고, `ThemeProvider` 안에 `{keepAwake && <KeepAwake />}` 를 렌더한다. "출입구 공용 태블릿" 주석은 `KeepAwake` 로 옮기고, 디스플레이 보호를 위해 설정에서 끌 수 있다는 이유를 덧붙인다.

- [ ] **Step 4: 문구.** `profile` 에 추가한다.

| key                | ko                                             | en                                                              |
| ------------------ | ---------------------------------------------- | --------------------------------------------------------------- |
| `keepAwake`        | 항상 켜짐                                      | Keep screen on                                                  |
| `keepAwakeOnDesc`  | 앱을 쓰는 동안 화면이 꺼지지 않습니다.         | The screen stays on while the app is in use.                    |
| `keepAwakeOffDesc` | 기기의 자동 잠금 설정에 따라 화면이 꺼집니다.  | The screen turns off based on the device's auto-lock setting.   |

- [ ] **Step 5: 설정 카드.** PIN 카드의 바깥 `View`, 제목, 설명 클래스를 그대로 쓰고(버튼이 없으니 `flex-wrap` 은 뺀다) 오른쪽에 react-native `Switch` 를 둔다. 설명은 `keepAwake` 에 따라 바뀐다. `accessibilityLabel` 은 제목, `accessibilityHint` 는 현재 설명. 색은 파일 위쪽에 `ICON_LIGHT`/`ICON_DARK` 처럼 상수로 둔다.

| prop                                         | light     | dark      |
| -------------------------------------------- | --------- | --------- |
| `trackColor.true` (accent)                   | `#1b1b1b` | `#f1f1f1` |
| `trackColor.false`, `ios_backgroundColor`    | `#d4d4d4` | `#525252` |
| `thumbColor` 켜짐 (on-accent)                | `#ffffff` | `#111111` |
| `thumbColor` 꺼짐                            | `#ffffff` | `#ffffff` |

- [ ] **Step 6: 확인.** Global Constraints 의 명령을 돌린다. 시뮬레이터 빌드는 `(cd ios && NO_MLKIT=1 pod install)` 후 `NO_MLKIT=1 yarn ios`. 로그인은 사용자에게 부탁한다. 확인할 것:
  - 카드가 목업 A 와 같다: iPad 와 iPhone 폭, light/dark, ko/en 에서 문구가 잘리지 않는다.
  - 스위치를 누르면 설명이 바로 바뀐다. 끄고 앱을 종료했다 다시 켜도 꺼짐이다.
  - 기존 저장 값이 있는 상태에서 올렸을 때 켜짐이고 다른 설정은 그대로다(`main` 빌드로 테마를 바꿔 둔 뒤 이 브랜치로 올린다).

- [ ] **Step 7: Commit.** `feat: 설정에서 화면 항상 켜짐을 켜고 끌 수 있게 추가`

---

### Task 2: 상단 바가 앱 테마를 따르게

**Files:**

- Modify: `src/app/_layout.tsx` (`RootStackLayout`, `RootLayout`)
- Modify: `src/app/punch/capture.tsx`, `src/app/face-capture.tsx`
- Reference: `../keyflow-talk-mobile-app/src/app/_layout.tsx:47-50`, `../keyflow-talk-mobile-app/src/app/(tabs)/chats/viewer.tsx:114`

**Interfaces:**

- Consumes: `RootStackLayout` 에 이미 있는 `isDark`

- [ ] **Step 1: 루트.** `RootLayout` 의 `<StatusBar style="auto" animated />` 를 지운다. `RootStackLayout` 에서 `<StatusBar style={isDark ? 'light' : 'dark'} animated />` 를 `Stack` 옆에 렌더하고, `Stack` 의 `screenOptions` 에 `statusBarStyle: isDark ? 'light' : 'dark'` 를 추가한다(`headerShown`, `contentStyle` 유지). keyflow 의 두 주석(Android 용인 이유, iOS 는 react-native-screens 가 쥐는 이유)도 옮긴다.

- [ ] **Step 2: 출퇴근 촬영.** 루트의 `punch/capture` `Stack.Screen` options 에 `statusBarStyle: 'light'` 를 추가하고, `punch/capture.tsx` 의 최상위 `View` 안에 `<StatusBar style="light" />` 를 렌더한다.

- [ ] **Step 3: 얼굴 촬영.** `face-capture.tsx` 는 한 화면에서 배경이 바뀌므로 루트 options 가 아니라 화면 안에서 지정한다. 화면 안에서 준 옵션은 렌더를 멈춰도 저절로 돌아오지 않으므로 두 단계 모두 명시한다.
  - 촬영 단계(`!photo`): `<Stack.Screen options={{ statusBarStyle: 'light' }} />` 와 `<StatusBar style="light" />`
  - 사진 확인 단계: `<Stack.Screen options={{ statusBarStyle: isDark ? 'light' : 'dark' }} />` (`isDark` 는 nativewind `useColorScheme`). Android 는 촬영 단계의 `<StatusBar>` 가 사라지면 루트 값으로 돌아온다.

- [ ] **Step 4: 확인.** Global Constraints 의 명령을 돌리고 iOS 시뮬레이터에서 본다. Android 에뮬레이터가 있으면 같은 항목을 확인하고, 없으면 확인하지 못했다고 보고한다.
  - 기기 다크 + 앱 라이트 → 검은 시계, 기기 라이트 + 앱 다크 → 흰 시계. 홈·얼굴 등록·설정 탭과 로그인 화면에서 본다.
  - 앱 "시스템" 에서 기기 테마를 바꾸면(`xcrun simctl ui booted appearance dark|light`) 바로 따라 바뀐다.
  - 라이트에서 출근 촬영 화면은 흰 시계, 닫으면 검은 시계.
  - 라이트에서 얼굴 촬영은 흰 시계. 사진 확인과 다시 찍기는 시뮬레이터에 카메라가 없어 기기에서 확인한다(Task 3).

- [ ] **Step 5: Commit.** `fix: 설정한 테마에 맞춰 상단 바 색이 바뀌게 수정`

---

### Task 2-1: 얼굴 등록 촬영 버튼 (추가 요청)

**Files:** `src/shared/components/camera/{FaceCamera.types.ts,useFaceTrigger.tsx,FaceCamera.tsx}`, `src/app/face-capture.tsx`, `src/shared/i18n/locales/{ko,en}.json`

- [x] `FaceCameraProps.shutterRef?: Ref<() => void>` — 있으면 자동 촬영을 하지 않고, 얼굴이 보일 때 부르면 한 번 찍는다.
- [x] `face-capture` 에 버튼(목업 A)과 `capture.manual`, `capture.shutter` 문구 추가.
- [ ] 기기 확인: 얼굴이 보여도 저절로 찍히지 않는다. 얼굴이 없으면 버튼이 흐리고 눌리지 않는다. 연속으로 눌러도 한 번만 찍힌다. 다시 찍기 뒤에도 버튼으로 찍힌다. 출퇴근 촬영은 지금처럼 자동이다.

---

### Task 3: 마무리 확인

- [ ] **Step 1: UI 리뷰.** 브랜치 코드 리뷰가 끝난 뒤 `AGENTS.md` 의 "Before finishing a branch" 대로 `better-interface` 를 이 브랜치가 바꾼 화면에만 실행한다. `HIGH` 가 화면 모습을 바꾸면 고치기 전에 사용자에게 묻는다.

- [ ] **Step 2: 기기 확인 (사용자 요청 지점).** **릴리스 빌드**로 한다. Expo 가 개발 빌드에서는 스스로 화면을 켜 두므로(`expo/src/launch/withDevTools`) 스위치를 꺼도 화면이 꺼지지 않는다. `(cd ios && pod install)` 후 `yarn ios --device --configuration Release`. 기기 자동 잠금은 30초나 가장 짧은 값으로 둔다.
  - 꺼짐 → 자동 잠금 시간이 지나면 화면이 꺼진다. 다시 켜짐 → 꺼지지 않는다.
  - 라이트에서 얼굴 촬영 → 사진 확인 → 다시 찍기: 시계가 흰색 → 검은색 → 흰색.

- [ ] **Step 3:** 확인한 것과 확인하지 못한 것을 나눠 보고한 뒤 `superpowers:finishing-a-development-branch` 로 넘어간다.
