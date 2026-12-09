# OnTime Punch Face Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 출입구 공용 태블릿에서 출근/퇴근 버튼 → 얼굴 자동 촬영 → 인식된 사람 모두의 출퇴근 기록, 그리고 사용자별 얼굴 등록 관리를 하는 Expo 앱을 만든다.

**Architecture:** 템플릿(expo-router + ky/React Query + Zustand + NativeWind)을 그대로 쓴다. 서버 호출 순서와 판정(누구를 기록하고 무엇을 실패로 볼지)은 React 와 무관한 순수 함수(`src/utils/`)에 두고 `node --test` 로 검증하며, 화면은 그 결과를 그리기만 한다. 카메라 감지는 `FaceCamera` 컴포넌트 하나에 가두어, 방법 1(VisionCamera)이 안 되면 그 파일만 방법 2(expo-camera + 서버 감지)로 바꾼다.

**Tech Stack:** Expo SDK 58, React Native 0.88, expo-router, NativeWind 5, ky, @tanstack/react-query, zustand, react-native-reanimated, expo-location, expo-audio, react-native-vision-camera(≥5.0.10) + react-native-vision-camera-face-detector + react-native-nitro-modules, expo-image-picker, expo-image-manipulator, expo-keep-awake.

**Spec:** `docs/superpowers/specs/2026-12-09-ontime-punch-face-design.md` — 실행자는 이 계획과 함께 읽는다. 목업은 `.superpowers/brainstorm/35126-1796796956/content/` 의 `home-final.html`, `capture-result.html`, `face-register.html`, `app-icon.html`.

## 진행 상황 (2026-12-09 밤 기준)

다른 기기에서 이어서 할 때 여기부터 읽는다. (`.superpowers/` 는 git 에 없으므로 이 절이 기록이다.)

| Task | 상태 | 남은 것 |
| --- | --- | --- |
| 1 앱 정체성 | 완료 (`ff3069d`) | — |
| 2 카메라 | 코드 작성, iOS 시뮬레이터 빌드·설치 성공 | Android 빌드 미실행, 실제 기기 감지 확인, gateway 확인(Step 6) 전부 미실시 |
| 3 순수 로직 | 완료, `yarn test` 12/12 | — |
| 4 API | 코드 작성 | 실제 호출 확인 미실시 (얼굴 API 경로 `api/faces` 는 가정) |
| 5 시안 승인 | 완료 (`cb5c365`): 1B · 2B · 3B · 4A, 스펙 5.8절에 기록 | — |
| 6 인증 | 역할 가드·세션 유지·keep-awake 작성 | `forbidden.tsx`(1B) 작성(`143d7a8`). 시뮬레이터 확인(Step 6) 미실시 |
| 7 위치·상태 | 코드 작성 | 화면에서 미확인 |
| 8 첫 화면 | 작성 (좁은 화면은 승인된 4A 그대로) | 시뮬레이터 확인 |
| 9 효과음 | mp3 생성, hook 작성 | 재생 미확인 |
| 10 촬영·기록 | 코드 작성 | 기기 확인 |
| 11 결과 | 코드 작성 | 시뮬레이터·기기 확인 |
| 12 얼굴 등록 | 목록·상세·사진첩 등록·삭제 작성, `faceErrorKey` 테스트 통과 | `face-capture.tsx`(3B) 작성(`1f5448d`). 시뮬레이터·기기 확인 미실시 |
| 13 프로필 | 2B 로 작성 (`064c8fe`) | light/dark·ko/en 화면 확인 |
| 14 아이콘·스플래시 | SVG·PNG·`expo.icon`·스플래시 설정·`AppLogo` 작성 (`43a9468`) | iOS 시뮬레이터에서 홈 화면 아이콘·스플래시·로그인 화면(light/dark) 확인 완료. Android 미확인. **그림은 스펙 설명으로 다시 그린 것**(아래 참고) |
| 15 마무리 | 미착수 | |

### 계획과 달라진 결정

- **iOS 얼굴 감지는 MLKit 을 쓰지 않는다.** GoogleMLKit 에 Apple Silicon 시뮬레이터용 바이너리가 없어 링크하면 시뮬레이터 빌드가 전부 실패한다. iOS 는 VisionCamera 내장 감지(`useObjectOutput({ types: ['face'] })`, `FaceCamera.ios.tsx`), Android 는 MLKit 플러그인(`FaceCamera.tsx`)을 쓰고, 플러그인은 `react-native.config.js` 로 iOS 링크에서 제외했다. 촬영 판정은 `useFaceTrigger.tsx` 공용. 기기 내 감지(방법 1)는 유지된다. iOS 쪽 얼굴 크기는 카메라 좌표 비율이라 `MIN_FACE_RATIO` 는 기기에서 조정이 필요할 수 있다.
- `npx expo install` 은 yarn v1 을 호출해 실패한다. `yarn add <패키지>@<SDK 58 버전>` 으로 설치한다. `react-native-nitro-image` 를 추가했다(VisionCamera peer).
- `punch/_layout.tsx` 는 만들지 않았다. `punch/capture`, `punch/result` 는 루트 Stack 의 화면이고 결과 화면은 `router.back()` 으로 첫 화면에 돌아간다.
- `UserSummary.groups` 는 `{ group: { name } }[]` (OpenAPI 기준).
- 출퇴근 기록 `id` 는 항상 응답 텍스트에서 문자열로 바꿔 파싱한다(64비트 대비).
- `attendance.dto.ts` 는 만들지 않았다(타입은 `src/utils/punch.ts`).

- 등록 미리보기(3B)에는 얼굴 테두리를 그리지 않는다(촬영 직후에는 좌표가 없다). 등록하지 않고 나가는 "취소" 버튼을 추가했다.
- 앱 아이콘: 승인된 원본 `app-icon.html` 은 git 에 없는 `.superpowers/brainstorm/` 에만 있어, 두 번째 기기에서 스펙 7절 설명(모서리 괄호 3개 + 웃는 얼굴 + 오른쪽 아래 초록 체크)대로 다시 그렸다. 원본과 다르면 `assets/brand/*.svg` 를 바꾸고 `npx sharp-cli` 로 PNG 를 다시 뽑는다.
- 스플래시 이미지를 플러그인 최상위 옵션으로 옮겼다(기존은 Android 전용). `expo.icon` 은 단색 fill, translucency 끔 — iOS 빌드로 확인 필요.

- **`SafeAreaView` 는 `@/shared/components/safe-area/SafeAreaView` 를 쓴다.** NativeWind 5 는 `react-native` 컴포넌트만 `className` 을 받으므로 `react-native-safe-area-context` 의 것을 그대로 쓰면 `className` 이 무시되어 화면이 찌그러진다(`styled()` 로 감싼 것).
- **탭 바**: iPadOS 네이티브 탭은 항상 위에 뜨고 아래로 내리는 옵션이 없어, iPad 와 Android 는 JS 탭 + 아래에 떠 있는 탭 바(`FloatingTabBar`, iOS 26+ 는 Liquid Glass, 그 외는 반투명 면)를 쓴다. iPhone 은 네이티브 탭 그대로.
- **추가 요구사항(2026-12-09)**: 출퇴근 응답의 `leaveWorkAt`(퇴근 예상), `clockOutTime`(실제 퇴근)을 결과에 담는다. 출근 카드에 "퇴근 예상 HH:mm", 실제 퇴근이 예상보다 이르면 경고음(`warning.m4a`) + 노란 카드·"조기 퇴근" 도장·흔들림(시안 `docs/superpowers/mockups/early-leave.html` 의 A). 필드 이름은 `bob-park/on-time-web` 의 `AttendanceRecord` 기준이며 실제 응답으로는 확인하지 못했다.
- 아바타 사진이 없으면 이름 첫 글자를 보여 준다(`UserAvatar` 의 `name`).
- 시뮬레이터 확인 완료(iPad Pro 11, 가로): 출퇴근 첫 화면(세 칸), 결과 화면(가짜 값), 프로필, 얼굴 등록 목록(실제 사용자 API). 미확인: 세로·dark·en 전 화면, 얼굴 상세·등록·삭제, 권한 없음 화면, 촬영(기기 필요), Android 전부.

- **실제 기기(iPad Pro 12.9 3세대, iPadOS 26.7.3) 확인, 2026-12-09 밤**: 얼굴 등록·인식·퇴근이 동작함을 사용자가 확인. 기기에서 찾아 고친 것 — (1) Expo `fetch` 는 `{ uri, name, type }` 폼 파트를 받지 않아 `expo-file-system` 의 `File` 로 보낸다, (2) 출근 기록 조회는 `.text()` 로 받되 `Accept: application/json` 을 명시한다(없으면 406). 얼굴 API gateway 경로 `/api/faces` 는 실제로 맞다. 기기 빌드는 `expo run:ios` 가 서명 인증서 없음으로 실패해 `xcodebuild -allowProvisioningUpdates DEVELOPMENT_TEAM=BQ7GXB2QRT` 로 했다.
- 오늘자 근태 기록이 없는 사용자는 출근이 서버에서 `404 No exist attendance record` 로 거절된다(서버 데이터 조건). 카드에는 서버 문구가 그대로 보인다.
- 그 밖에 추가된 것: 출근·퇴근 버튼(원형 아이콘), 시계(웃는 얼굴 + 초 고리, 숫자 글꼴 Fredoka, 토·일 색), 로딩 고리(`LoadingRing`), 로그아웃 확인, 프로필 테마 미리보기 타일. 시안은 `docs/superpowers/mockups/`.

- **마무리 점검(Task 15), 2026-12-09 밤**: 브랜치 전체 코드 리뷰(Critical 0, Important 6, Minor 12)와 `better-interface` UI 리뷰(HIGH 7, MEDIUM 7, LOW 1)를 했다. Important 6건, Minor 11건, HIGH 7건을 고쳤다(`078252c`, `53e958c`, `ba7d09e` 와 그다음 커밋). 고친 것 중 기기에서 다시 볼 것 — 퇴근은 이제 출근 기록 조회 응답의 `clockInTime` 이 있어야 한다(필드 이름은 `on-time-web` 타입 기준, 실제 응답 미확인). 남긴 것 — UI 리뷰의 MEDIUM 7건·LOW 1건(VoiceOver 알림, 일부 버튼의 role, 카메라 위 글자 대비, 글자 크기 확대 시 고정 높이, 실패 안내 2초, 영어 복수형, 얼굴 목록 다음 쪽 불러오기, 영어 log in/sign in 혼용).
- PIN: 얼굴 등록 탭과 등록용 촬영 화면을 4/6자리 PIN 으로 잠글 수 있다(프로필에서 등록·변경·제거, 5회 실패 시 30초 잠금, 로그아웃하면 초기화).

### 알려진 문제

- 두 번째 기기(2026-12-09 밤): CocoaPods(brew)와 iOS 27.2 시뮬레이터 런타임을 설치해 iPad Pro 11 시뮬레이터(`OPF iPad 11`)에서 빌드·실행했다. `xcode-select` 가 CommandLineTools 를 가리키므로 명령 앞에 `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer` 를 붙인다. typed routes 포함 `tsc` 통과. Android SDK·ffmpeg 는 없다(Android 확인 불가).

- 아이콘 글꼴 오류(`getAssetByID`)는 `metro.config.js` 우회로 해결됨 — 로그인 버튼 아이콘이 시뮬레이터에서 보이는 것을 확인했다.
- 시뮬레이터 실행: Xcode 27 에는 Simulator.app 이 없고 `simctl` 이 부팅 직후 한동안 멈춘다. 앱 열기는 `xcrun simctl openurl <udid> "exp+ontime-punch-face-app://?__expo_url=http%3A%2F%2Flocalhost%3A8081&__expo_disable_fab=1&__expo_disable_onboarding=1"`.
- 로그인 이후 화면은 한 번도 실행해 보지 못했다(계정 필요). 인증 서버 client 에 scope `users:read:summary` 와 redirect URI `ontimepunchface://callback`, `ontimepunchface://login` 등록이 필요하다.

---

## Global Constraints

- 브랜치 `feature/checked-in-face` 에서 작업한다. worktree·새 브랜치 금지. push 는 사용자가 요청할 때만.
- `.env`, `google-services.json`, `GoogleService-Info.plist` 는 읽지도 수정하지도 않는다.
- 규칙 문서: `AGENTS.md`, `docs/agents/**`. 컴포넌트 본문은 section comment 순서를 지키고, 셀렉터는 속성 단위, API 함수는 `api` + `generateAuthHeader(accessToken)` + `.json<DTO>()`.
- 모든 API 호출(얼굴 API 포함)은 `EXPO_PUBLIC_API_HOST` 의 gateway 로 가고 `Authorization: Bearer <access token>` 을 붙인다.
- 사용자 ID 는 끝까지 `string`. `Number()`·`parseInt` 로 바꾸지 않는다.
- 디자인은 Astryx(`docs/design/astryx-design.md`): 색은 `@theme` 토큰(`-dark` 짝 포함)으로만, 12px/16px 모서리, 상태 색은 상태 표시에만. hex 하드코딩은 prop 으로만 색을 받는 곳(아이콘 color 등)에 한한다.
- 모든 사용자 노출 문구는 `src/shared/i18n/locales/{ko,en}.json` 에 둔다. light/dark 모두 대응.
- 터치 대상은 최소 44pt. 애니메이션은 `react-native-reanimated`, OS "동작 줄이기"를 따른다.
- 반응형 기준: 너비 ≥1024 세 칸, 768~1023 두 칸, <768 한 줄. 고정 px 폭 금지.
- 조정 상수(스펙 값): 얼굴 유지 시간 500ms, 촬영 화면 무얼굴 제한 30초, 결과 화면 자동 복귀 5초, 방금 기록 20건, `workType` 은 `OFFICE`.
- 매 task 끝의 공통 검증: `yarn lint` 통과, `yarn prettier` 후 diff 없음, `npx tsc --noEmit` 통과, `yarn test` 통과(Task 3 이후).
- 커밋 prefix: `feat` / `fix` / `refactor` / `build` / `docs` / `test`. 메시지 끝에 세션의 attribution 줄을 붙인다.
- 목업이 없는 화면(Task 5 가 다루는 것)은 사용자 승인 전에 코딩하지 않는다.

## Review Focus

1. 인식 응답에 얼굴이 0개이거나 인식 요청이 실패 → 아무도 기록하지 않고 실패음, 첫 화면 복귀 (Task 3 `soundFor`, Task 10 기기 확인).
2. 여러 명 중 한 명의 기록만 실패 → 나머지는 기록되고 그 사람만 실패 카드 (Task 3 `recordPunches` 테스트).
3. 퇴근인데 오늘 출근 기록이 없음 / 어제 기록만 있음 → `NO_CLOCK_IN_TODAY` 실패, 서버 호출 없음 (Task 3 테스트).
4. 밤새 방치 후 토큰 만료, 또는 Wi-Fi 순간 끊김 → 로그아웃되지 않고, 인증 실패일 때만 로그인 화면 (Task 3 `isAuthFailure` 테스트, Task 6).
5. 요청이 진행 중인데 카메라가 계속 얼굴을 감지 → 요청은 한 번만 (Task 10: `onCapture` 는 활성 구간당 1회, 기기 확인).

---

### Task 1: 앱 정체성 변경과 템플릿 정리

**Files:**
- Modify: `app.config.ts`, `package.json`(`name`), `src/shared/store/rootStore.ts`, `src/shared/providers/auth/AuthProvider.tsx`, `src/app/login.tsx`, `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/_layout.ios.tsx`, `src/shared/i18n/locales/{ko,en}.json`, `README.md`(앱 이름·설명 한 단락)
- Delete: `src/app/(tabs)/schedule/`, `src/app/(tabs)/notification/`, `src/domain/notifications/`, `src/shared/providers/notification/`
- Create: `src/app/(tabs)/faces/_layout.tsx`, `src/app/(tabs)/faces/index.tsx`(빈 자리 화면)

**Interfaces:**
- Produces: 탭 route 이름 `(home)`, `faces`, `profile`. i18n 키 `tabs.home`(출퇴근/Punch), `tabs.faces`(얼굴 등록/Faces), `tabs.profile`(프로필/Profile). scheme `ontimepunchface`.

- [ ] **Step 1: `app.config.ts` 수정** — `name: 'OnTime Punch Face'`, `slug: 'ontime-punch-face-app'`, `scheme: 'ontimepunchface'`, `orientation: 'default'`, `ios.bundleIdentifier: 'org.bobpark.ontime-punch-face-app'`, `android.package: 'org.bobpark.ontimepunchfaceapp'`. `android.googleServicesFile`, `ios.infoPlist.UIBackgroundModes`, `expo-notifications` 플러그인, `expo-audio` 의 `microphonePermission` 옵션을 제거한다(`'expo-audio'` 플러그인 자체는 유지). `extra.eas.projectId` 는 건드리지 않는다.
- [ ] **Step 2: 알림 제거** — 위 Delete 목록을 지우고, `_layout.tsx` 에서 `NotificationProvider` 를, `rootStore.ts` 에서 notification slice·`userProviderId` 를, `AuthProvider.handleLogout` 에서 `deleteUserNotificationProvider` 호출을 제거한다. `package.json` 에서 `expo-notifications`, `expo-device` 를 제거한다(`yarn remove`). `react-native-toast-message` 는 다른 곳에서 쓰지 않으면 함께 제거한다.
- [ ] **Step 3: 이름 맞추기** — `rootStore.ts` 의 persist/devtools name 을 `'ontime-punch-face-app'` 로, `AuthProvider` 의 scheme 기본값 2곳을 `'ontimepunchface'` 로, `login.tsx` 의 제목을 `OnTime Punch Face`, scopes 를 `['openid', 'profile', 'users:read:summary']` 로 바꾼다. `login.tsx` 의 한국어 문구는 i18n 키(`login.button`, `login.loading`)로 옮긴다.
- [ ] **Step 4: 탭 3개** — 두 탭 레이아웃 모두 `(home)` / `faces` / `profile` 만 남긴다. 아이콘: iOS `NativeTabs` 는 SF Symbol `clock` / `faceid` / `person`, JS `Tabs`(Android)는 Ionicons `time` / `scan` / `person` (비활성은 `-outline`).
- [ ] **Step 5: 검증** — `npx expo config --type public | grep -E "name|slug|scheme|bundleIdentifier|package|orientation"` 출력이 Step 1 값과 같다. `grep -rn "notification" src` 결과 없음. 공통 검증(lint/prettier/tsc) 통과.
- [ ] **Step 6: Commit** — `refactor: rebrand template to ontime punch face and drop push notifications`

### Task 2: 타당성 확인 (감지 방식 결정 지점)

**Files:**
- Modify: `package.json`, `app.config.ts`(카메라·사진첩 권한 플러그인)
- Create: `src/shared/components/camera/FaceCamera.tsx`, `src/shared/components/camera/constants.ts`
- Modify(임시): `src/app/(tabs)/faces/index.tsx` 에 `FaceCamera` 를 띄워 감지 여부를 표시

**Interfaces:**
- Produces:
  ```ts
  // constants.ts
  export const FACE_HOLD_MS = 500;        // 얼굴이 이 시간 유지되면 촬영
  export const MIN_FACE_RATIO = 0.12;     // 얼굴 폭 / 프리뷰 폭 하한 (기기에서 조정)
  export const CAPTURE_IDLE_TIMEOUT_MS = 30_000;
  // FaceCamera.tsx
  export interface CapturedPhoto { uri: string; width: number; height: number } // JPEG, EXIF 회전 적용된 크기
  export default function FaceCamera(props: {
    active: boolean;                       // false 면 감지·촬영 중지
    onFaceVisibleChange?: (visible: boolean) => void;
    onCapture: (photo: CapturedPhoto) => void; // active 구간당 최대 1회
  }): React.ReactElement;
  ```
- [ ] **Step 1: 의존성 설치** — `npx expo install react-native-vision-camera react-native-nitro-modules expo-image-picker expo-image-manipulator expo-keep-awake` 와 `yarn add react-native-vision-camera-face-detector`. `ctx7` 로 VisionCamera 5 와 face-detector 의 Expo config plugin·사용법을 확인하고(`npx ctx7@latest docs /margelo/react-native-vision-camera "..."`, `/luicfrr/react-native-vision-camera-face-detector`) `app.config.ts` 에 카메라 권한 문구(ko 기준 "출퇴근 얼굴 인식을 위해 카메라를 사용합니다")와 사진첩 권한 문구를 넣는다.
- [ ] **Step 2: `FaceCamera` 구현(방법 1)** — 전면 카메라, 기기 내 얼굴 감지, 얼굴 폭 비율 ≥ `MIN_FACE_RATIO` 가 `FACE_HOLD_MS` 동안 유지되면 사진을 찍어 JPEG(긴 변 1600px 이하로 `expo-image-manipulator` 리사이즈)로 `onCapture` 호출. 호출 후에는 `active` 가 false→true 로 다시 바뀔 때까지 재촬영하지 않는다. 권한이 없으면 요청하고, 거부되면 안내 문구와 설정 열기 버튼을 보여 준다.
- [ ] **Step 3: 빌드** — `npx expo prebuild --clean` 후 `yarn ios`, `yarn android`. 둘 다 빌드가 끝나고 앱이 뜨는지 확인한다. 실패하면 오류 전문을 기록한다.
- [ ] **Step 4: 기기 확인 (사용자 요청 지점)** — 시뮬레이터는 얼굴 감지가 안 되므로, 사용자에게 실제 iPad 와 Android 기기에 dev build 를 설치해 얼굴 등록 탭에서 "얼굴 감지됨" 표시가 뜨고 자동 촬영되는지 확인을 요청한다. 가로·세로 회전 시 프리뷰 방향도 확인받는다.
- [ ] **Step 5: 결정** — 두 플랫폼 모두 되면 방법 1 유지. 한쪽이라도 빌드 또는 감지가 안 되면 `FaceCamera.tsx` 만 방법 2 로 다시 쓴다: `expo-camera` 로 1초 간격 촬영 → Task 4 의 `recognizeFaces` 호출 → 얼굴이 1개 이상이면 그 사진으로 `onCapture`. 이 경우 VisionCamera 관련 3개 패키지를 제거하고, 결정과 근거를 스펙 4절에 한 줄 추가한다. 인터페이스는 그대로다.
- [ ] **Step 6: gateway 확인 (실제 호출)** — 사용자에게 access token 을 받을 방법을 묻는다(권장: dev build 에서 로그인 후 임시 로그로 호출 결과만 확인. `ontime` CLI 의 저장 토큰을 쓰려면 사용자 허락 필요). 확인할 것 네 가지와 결과를 스펙 3절에 기록한다:
  1. 얼굴 API 경로: `GET {host}/api/faces?size=1` 이 200 인가(아니면 사용자에게 gateway 경로를 묻는다).
  2. `GET /api/v2/attendance/records?userUniqueId=<문자열 ID>&startDate=&endDate=` 가 200 이고 배열인가, 항목의 `id` 가 JSON 숫자인지 문자열인지, 2^53 을 넘는 크기인지.
  3. `POST /api/v2/attendance/records/clock/in` 에 `userUniqueId` 를 **문자열**로, 로그인 계정과 **다른** 사용자로 보내 성공하는가(테스트 대상 사용자는 사용자에게 지정받는다. 호출은 1회).
  4. 같은 사용자에게 `clock/in` 을 한 번 더 보냈을 때의 응답(상태 코드와 `code`)을 기록한다.
  결과에 따른 처리: 문자열 ID 가 거절되면 요청 본문을 직접 조립해 따옴표 없는 숫자로 보낸다. 기록 `id` 가 2^53 을 넘는 JSON 숫자면 응답을 `text()` 로 받아 `"id":\s*(\d+)` 를 문자열로 치환한 뒤 파싱한다. 둘 다 Task 4 의 `attendance.ts` 안에서만 처리한다.
- [ ] **Step 7: Commit** — `build: add camera stack and face camera component`

### Task 3: 순수 로직과 테스트

**Files:**
- Create: `src/utils/faceBox.ts`, `src/utils/punch.ts`, `src/utils/auth.ts`, 그리고 각각의 `*.test.ts`
- Modify: `package.json`(`"test": "node --test \"src/utils/**/*.test.ts\""`), `tsconfig.json`(`"allowImportingTsExtensions": true`)

Node 26 은 TypeScript 를 그대로 실행한다. 이 파일들은 `@/` alias·enum·React/Expo import 를 쓰지 않고, 테스트는 `./punch.ts` 처럼 확장자를 붙여 import 한다.

**Interfaces:**
- Produces:
  ```ts
  // faceBox.ts
  export type Box = { x: number; y: number; width: number; height: number };
  export type Size = { width: number; height: number };
  /** 이미지 픽셀 좌표의 box 를, 이미지를 contain 으로 맞춘 view 안의 좌표로 옮긴다(여백 offset 포함). */
  export function scaleBox(box: Box, image: Size, view: Size): Box;

  // punch.ts
  export const UNREGISTERED = 'unregistered face';
  export type PunchKind = 'IN' | 'OUT';
  export type Coords = { latitude: number; longitude: number };
  export type RecognizedFace = { userUniqueId: string; similarity: number | null; box: Box };
  export type AttendanceRecord = { id: string; workingDate: string };
  export type PunchOutcome =
    | { face: RecognizedFace; status: 'recorded' }
    | { face: RecognizedFace; status: 'unregistered' }
    | { face: RecognizedFace; status: 'failed'; reason: string }; // 'NO_CLOCK_IN_TODAY' 또는 서버 detail
  export type PunchApi = {
    clockIn(req: { userUniqueId: string; workType: 'OFFICE' } & Coords): Promise<unknown>;
    clockOut(req: { userUniqueId: string; attendanceRecordId: string } & Coords): Promise<unknown>;
    getRecords(req: { userUniqueId: string; startDate: string; endDate: string }): Promise<AttendanceRecord[]>;
  };
  export function pickTodayRecordId(records: AttendanceRecord[], today: string): string | undefined; // workingDate===today 인 마지막 항목
  export function recordPunches(kind: PunchKind, faces: RecognizedFace[], coords: Coords, today: string, api: PunchApi): Promise<PunchOutcome[]>; // faces 와 같은 순서, 절대 reject 하지 않음
  export function soundFor(outcomes: PunchOutcome[]): 'success' | 'failure'; // recorded 가 1개 이상이면 success
  export function errorReason(error: unknown): string; // ProblemDetail 의 detail, 없으면 message, 없으면 'UNKNOWN'

  // auth.ts
  export function isManagerOrAbove(role?: string): boolean;      // ROLE_ADMIN, ROLE_MANAGER 만 true
  export function isAuthFailure(error: unknown): boolean;        // 서버가 인증 실패라고 답한 경우만 true
  ```
- [ ] **Step 1: 실패하는 테스트 작성** (`node:test` + `node:assert/strict`)
  - `faceBox.test.ts`: 이미지 1000×500 을 view 500×500 에 맞추면 `scaleBox({x:100,y:50,width:200,height:100}, …)` 는 `{x:50,y:150,width:100,height:50}` (scale 0.5, 세로 여백 125). 이미지 500×1000 → view 500×500 이면 가로 여백 125 가 더해진다.
  - `punch.test.ts`:
    - `pickTodayRecordId([{id:'1',workingDate:'2026-12-08'},{id:'2',workingDate:'2026-12-09'},{id:'3',workingDate:'2026-12-09'}], '2026-12-09') === '3'`; 오늘 것이 없으면 `undefined`.
    - IN, 얼굴 `[A, UNREGISTERED, B]`, `clockIn` 이 B 에서만 reject(`{detail:'이미 출근'}`) → 결과 상태 `['recorded','unregistered','failed']`, B 의 `reason === '이미 출근'`, `clockIn` 호출은 2회이고 `workType:'OFFICE'` 와 좌표가 들어 있다, 호출된 `userUniqueId` 가 입력 문자열과 `===`.
    - OUT, `getRecords` 가 어제 기록만 반환 → `failed` / `'NO_CLOCK_IN_TODAY'`, `clockOut` 호출 0회.
    - OUT, 오늘 기록 `id:'13286'` → `clockOut` 이 `attendanceRecordId:'13286'` 로 1회 호출.
    - OUT, `getRecords` 자체가 reject → 그 사람만 `failed`, 다른 사람은 계속 처리.
    - `soundFor([])==='failure'`, 전부 unregistered → `'failure'`, 하나라도 recorded → `'success'`.
  - `auth.test.ts`: `isManagerOrAbove('ROLE_ADMIN')`, `('ROLE_MANAGER')` true / `('ROLE_USER')`, `(undefined)` false. `isAuthFailure(new TypeError('Network request failed'))` false, `({code:'invalid_grant'})` true, `({response:{status:401}})` true, `({response:{status:503}})` false, `(new Error('timeout'))` false.
- [ ] **Step 2: 실패 확인** — `yarn test` → 모듈 없음으로 FAIL.
- [ ] **Step 3: 구현** — 위 시그니처대로. `recordPunches` 는 얼굴마다 `try/catch` 로 독립 처리하고 `Promise.all` 로 병렬 실행한다.
- [ ] **Step 4: 통과 확인** — `yarn test` → 전부 PASS. 공통 검증 통과.
- [ ] **Step 5: Commit** — `feat: add punch, face box and auth pure logic with tests`

### Task 4: API 모듈과 query hook

**Files:**
- Create: `src/domain/faces/apis/faces.dto.ts`, `src/domain/faces/apis/faces.ts`, `src/domain/faces/queries/faces.tsx`, `src/domain/attendance/apis/attendance.dto.ts`, `src/domain/attendance/apis/attendance.ts`
- Modify: `src/domain/users/apis/users.dto.ts`, `src/domain/users/apis/users.ts`; Create: `src/domain/users/queries/users.tsx`

**Interfaces:**
- Consumes: Task 3 의 `Box`, `RecognizedFace`, `AttendanceRecord`, `Coords`; Task 2 Step 6 의 gateway 확인 결과(경로, ID 직렬화).
- Produces:
  ```ts
  // faces.dto.ts
  interface RegisteredFace { id: number; userUniqueId: string; createdAt: string; box: Box | null; imageUrl: string | null }
  // faces.ts  (경로 prefix 는 'api/faces' — Task 2 결과로 확정)
  recognizeFaces(imageUri: string, auth: AuthRequestHeader): Promise<{ faces: RecognizedFace[] }>;
  getFaces(req: { userUniqueId?: string; page: number; size: number }, auth): Promise<PagedModel<RegisteredFace>>;
  registerFace(req: { userUniqueId: string; imageUri: string }, auth): Promise<{ id: number; userUniqueId: string; box: Box }>;
  deleteFace(id: number, auth): Promise<void>;
  // faces.tsx
  useUserFaces({ userUniqueId }): { faces: RegisteredFace[]; isLoading: boolean; fetchNextPage; hasNextPage };   // key ['faces', userUniqueId]
  useRegisterFace({ userUniqueId }, handle: QueryMutationHandle<…>): { registerFace; isLoading };               // 성공 시 ['faces', userUniqueId] invalidate
  useDeleteFace({ userUniqueId }, handle): { deleteFace; isLoading };
  // attendance.ts
  clockIn(req, auth), clockOut(req, auth), getAttendanceRecords(req, auth): Promise<AttendanceRecord[]>;        // PunchApi 와 같은 req 모양, 기록 id 는 string 으로 변환해 반환
  // users
  interface UserSummary { id: string; userId: string; username: string; position?: { name: string }; groups: { name: string }[] }
  getUserSummaries(req: { username?: string; page: number; size: number }, auth): Promise<PagedModel<UserSummary>>; // isDeleted=false, sort=username,asc
  getUserSummary(id: string, auth): Promise<UserSummary>;
  getUserAvatarUrl(id: string): string;                                  // `${API_HOST}/api/v1/users/${id}/avatar`
  useUserSummaries({ username }): { users; isLoading; fetchNextPage; hasNextPage };  // key ['users','summaries',username]
  useUserSummary({ id }): { user?: UserSummary; isLoading };                          // key ['users', id, 'summary'], staleTime 1시간
  ```
- [ ] **Step 1: DTO 확정** — `position`·`groups` 의 실제 필드명은 `~/Downloads/authorization-server-apis.json` 의 `schema-user-position-response`, `schema-user-group-response` 를 `python3 -I` 로 읽어 맞춘다(위 `name` 은 가정).
- [ ] **Step 2: 구현** — multipart 는 `FormData` 에 `{ uri, name: 'face.jpg', type: 'image/jpeg' }` 를 넣는다(등록의 폼 필드명은 `user_unique_id`, `image`). 무한 스크롤은 기존 `getNextPageParams` 를 쓴다. ky 에러는 `HTTPError.response.json()` 의 ProblemDetail/FastAPI `{detail}` 을 읽어 `detail` 과 `status` 를 가진 객체로 다시 throw 해 `errorReason` 이 읽을 수 있게 한다(`src/shared/api/index.ts` 의 `afterResponse` 가 아니라 `beforeError` hook 한 곳에서).
- [ ] **Step 3: 검증** — 공통 검증. dev build 에서 임시로 `getFaces({page:0,size:1})` 와 `getUserSummaries({page:0,size:1})` 를 호출해 200 과 예상 모양을 확인하고 임시 코드는 지운다.
- [ ] **Step 4: Commit** — `feat: add faces, attendance and user summary apis`

### Task 5: 남은 화면 목업 승인 (사용자 승인 지점)

**Files:** `.superpowers/brainstorm/…/content/` 에 새 html(커밋 대상 아님), 승인 결과는 스펙 5.8절에 추가.

- [ ] **Step 1** — `ui-ux-pro-max` 스킬과 Visual Companion(`superpowers:brainstorming` 의 `visual-companion.md`)으로 화면마다 시안 3개 이상을 보여 준다: (a) 권한 없음 화면, (b) 프로필, (c) 얼굴 등록의 촬영 미리보기("등록"/"다시 찍기"), (d) 폰·세로(<768, 768~1023)에서의 출퇴근 화면과 얼굴 등록 목록→상세. 기존 목업의 색·모서리·탭을 그대로 쓴다. Orca 안이면 `orca tab create --url <url>` 로 연다.
- [ ] **Step 2** — 사용자가 고른 안을 스펙 5.8절에 화면별 한두 줄로 적고 커밋한다(`docs: record approved mockups for remaining screens`). 승인 전에는 Task 6·8·12·13 의 해당 화면을 코딩하지 않는다.

### Task 6: 인증 — 역할 제한, 세션 유지, 화면 꺼짐 방지

**Files:**
- Modify: `src/shared/providers/auth/AuthProvider.tsx`, `src/app/_layout.tsx`, `src/app/login.tsx`, locales
- Create: `src/app/forbidden.tsx`

**Interfaces:**
- Consumes: `isManagerOrAbove`, `isAuthFailure` (Task 3).
- Produces: `AuthContext` 에 `isManager: boolean`, `sessionExpired: boolean` 추가.

- [ ] **Step 1: 역할 가드** — `_layout.tsx` 의 `Stack.Protected` 를 셋으로 나눈다: `isLoggedIn && isManager` → `(tabs)`, `punch`, `face-capture` / `isLoggedIn && !isManager` → `forbidden` / `!isLoggedIn` → `login`, `callback`. 각 `redirectTo` 를 명시한다(기존 주석의 이유 그대로).
- [ ] **Step 2: `forbidden.tsx`** — Task 5 에서 승인된 안. 문구 `forbidden.title`("관리자 권한이 없습니다"), `forbidden.description`("매니저 이상 권한 계정만 사용할 수 있습니다"), 로그아웃 버튼(`onLogout`).
- [ ] **Step 3: 세션 유지** — `AuthProvider` 의 userinfo 조회 실패와 `refreshAsync` 실패 처리에서, `isAuthFailure(err)` 일 때만 로그아웃한다. 이 자동 로그아웃은 브라우저(end-session)를 열지 않고 토큰만 지운 뒤 `sessionExpired = true` 로 둔다. 그 외 오류는 상태를 유지하고 30초 뒤 다시 시도한다. 사용자가 누른 로그아웃은 기존 동작(end-session) 그대로다.
- [ ] **Step 4: 로그인 화면 안내** — `sessionExpired` 면 `login.sessionExpired`("관리자가 다시 로그인해야 합니다")를 보여 준다. 로그인 성공 시 false 로 돌린다.
- [ ] **Step 5: 화면 꺼짐 방지** — `_layout.tsx` 의 `RootLayout` 에서 `useKeepAwake()`.
- [ ] **Step 6: 검증** — 공통 검증. 시뮬레이터: `ROLE_USER` 계정 로그인 → 권한 없음 화면과 로그아웃 동작, 매니저 계정 → 탭 진입. 로그인 상태에서 Mac 네트워크를 끊고 1분 뒤 다시 연결해도 탭 화면에 머무는지 확인(Review Focus 4). 테스트 계정이 없으면 사용자에게 요청한다.
- [ ] **Step 7: Commit** — `feat: gate app by manager role and keep kiosk session alive`

### Task 7: 위치와 방금 기록 상태

**Files:**
- Create: `src/shared/location/useCurrentLocation.tsx`, `src/domain/attendance/store/attendance.state.ts`, `src/domain/attendance/store/slice.ts`
- Modify: `src/shared/store/rootStore.ts`

**Interfaces:**
- Produces:
  ```ts
  useCurrentLocation(): { coords?: Coords; address?: string; status: 'loading' | 'ready' | 'denied' | 'unavailable'; refresh(): Promise<Coords | undefined> };
  // address: reverseGeocodeAsync 결과를 "시/도 구/군 도로명 번호" 순으로 이은 문자열. 실패 시 undefined (화면은 좌표를 소수 5자리로 표시)
  type RecentPunch = { userUniqueId: string; username: string; kind: PunchKind; at: string /* ISO */ };
  type LastPunch = { kind: PunchKind; photo: CapturedPhoto; outcomes: PunchOutcome[]; names: Record<string, string>; at: string };
  type AttendanceState = {
    recentPunches: RecentPunch[];                         // 최신순, 최대 20
    addRecentPunches(items: RecentPunch[]): void;         // action 'attendance/addRecentPunches'
    lastPunch?: LastPunch;                                // persist 하지 않음
    setLastPunch(p?: LastPunch): void;                    // action 'attendance/setLastPunch'
  };
  ```
- [ ] **Step 1** — slice 를 만들고 `rootStore` 에 합성, `partialize` 화이트리스트에 `recentPunches` 만 추가한다(이름·시각뿐이라 민감 정보 아님. 사진 경로와 `lastPunch` 는 넣지 않는다).
- [ ] **Step 2** — `useCurrentLocation`: 마운트 시 사용 중 권한 요청 → `getLastKnownPositionAsync` 로 즉시 채우고 `getCurrentPositionAsync` 로 갱신. `refresh()` 는 최신 좌표를 다시 얻어 반환하고, 실패하면 최근 5분 이내의 캐시 좌표를, 그것도 없으면 `undefined` 를 반환한다.
- [ ] **Step 3: 검증·Commit** — 공통 검증. `feat: add location hook and recent punches state`

### Task 8: 출퇴근 첫 화면

**Files:**
- Modify: `src/app/(tabs)/(home)/index.tsx`, `src/app/global.css`(상태 색 토큰 `success`/`info`/`warning`/`error` 의 fill·muted·text 와 `-dark` 짝, Astryx 표 값), locales
- Create: `src/domain/attendance/components/PunchButton.tsx`, `src/domain/attendance/components/RecentPunchList.tsx`, `src/shared/components/clock/Clock.tsx`

- [ ] **Step 1** — 목업 `home-final.html` 대로: 정보(시계 초 단위·날짜, 현재 위치 카드, 로그인 계정 카드) / 버튼(출근 = accent 채움, 퇴근 = surface + divider 테두리, 아이콘 Ionicons `log-in-outline` / `log-out-outline`) / 방금 기록(아바타 `getUserAvatarUrl`, 이름, `dayjs` 로 "08:51"·"어제 18:32", 출근 배지 success-muted·퇴근 배지 info-muted, 빈 상태 문구). 반응형은 `useWindowDimensions().width` 로 세 칸/두 칸/한 줄(Task 5 승인안). 탭 바에 가리지 않도록 아래 여백을 준다.
- [ ] **Step 2** — 버튼을 누르면 `router.push({ pathname: '/punch/capture', params: { kind: 'IN' | 'OUT' } })`. 위치 `status` 가 `denied`/`unavailable` 이면 버튼 영역 위에 경고 카드(`home.locationRequired`)와 설정 열기 버튼을 보여 주고, 버튼을 눌러도 이동하지 않는다.
- [ ] **Step 3: 검증** — 공통 검증. iPad 시뮬레이터(mini, 11", 13")에서 가로·세로, light/dark, ko/en 을 확인하고 스크린샷을 남긴다. iPad 에서 네이티브 탭이 아래에 고정되는지 확인하고, 위에 뜨면 아래 고정 방법을 찾아 적용하되 안 되면 사용자에게 묻는다(스펙 5.1).
- [ ] **Step 4: Commit** — `feat: add punch home screen`

### Task 9: 효과음

**Files:** Create: `assets/sounds/success.mp3`, `assets/sounds/failure.mp3`, `src/shared/sound/usePunchSound.tsx`

**Interfaces:** `usePunchSound(): { play(kind: 'success' | 'failure'): void }` — `expo-audio` 의 `useAudioPlayer` 2개, 무음 스위치와 무관하게 재생되도록 `setAudioModeAsync({ playsInSilentMode: true })`.

- [ ] **Step 1** — `ffmpeg` 로 직접 만든다(라이선스 문제 없음): 성공음은 880Hz 0.12초 + 1320Hz 0.2초 상승 2음, 실패음은 220Hz 0.35초 1음, 둘 다 끝에 fade-out. `ffmpeg` 가 없으면 사용자에게 설치를 요청하거나 음원 파일을 받는다.
- [ ] **Step 2: 검증·Commit** — `afplay` 로 두 파일이 구분되어 들리는지 확인. 공통 검증. `feat: add punch result sounds`

### Task 10: 촬영 화면과 기록 실행

**Files:** Create: `src/app/punch/_layout.tsx`, `src/app/punch/capture.tsx`, `src/domain/attendance/queries/punch.tsx`; Modify: `src/app/(tabs)/faces/index.tsx`(Task 2 의 임시 코드 제거), locales

**Interfaces:**
- Consumes: `FaceCamera`, `recognizeFaces`, `clockIn`/`clockOut`/`getAttendanceRecords`, `getUserSummary`, `recordPunches`, `soundFor`, `useCurrentLocation`, `usePunchSound`, attendance slice.
- Produces: `usePunch(): { punch(kind: PunchKind, photo: CapturedPhoto): Promise<'done' | 'no-face' | 'no-location' | 'error'>; isLoading }` — 순서: `refresh()` 로 좌표 → 없으면 `'no-location'`(서버 호출 없음) → `recognizeFaces` → 얼굴 0개면 `'no-face'` → `recordPunches`(today 는 `dayjs().format('YYYY-MM-DD')`) → 등록된 얼굴의 이름을 `queryClient.fetchQuery(['users', id, 'summary'])` 로 조회(실패 시 ID) → `setLastPunch`, `addRecentPunches`(recorded 만) → `'done'`. 어느 경우든 `play(soundFor(...))` 또는 실패음을 한 번 낸다.

- [ ] **Step 1** — `capture.tsx`: 목업 `capture-result.html` 의 촬영 화면. 전체 화면 `FaceCamera`, 왼쪽 위 취소 버튼과 출근/퇴근 칩, 얼굴이 보이면 안내선 색을 success 로, 아래 안내 문구(`capture.guide`, `capture.auto`). `onCapture` → `active=false` 로 두고 "확인 중" 오버레이 → `punch()`. 결과 `'done'` 이면 `router.replace('/punch/result')`, 그 외에는 사유 문구(`capture.noFace`, `capture.noLocation`, `capture.error`)를 2초 보여 주고 `router.back()`. `CAPTURE_IDLE_TIMEOUT_MS` 동안 촬영이 없으면 `router.back()`.
- [ ] **Step 2: 검증** — 공통 검증. 기기 확인(사용자 요청 지점): 한 명 출근 → 기록됨, 미등록 얼굴 → 기록 안 됨·실패음, 얼굴 없이 30초 → 첫 화면, 촬영 직후 계속 카메라를 봐도 서버 요청이 1회(dev 로그로 확인, Review Focus 5), 인식 요청 실패(기기 네트워크 끊기) → 실패음과 첫 화면 복귀(Review Focus 1).
- [ ] **Step 3: Commit** — `feat: add face capture screen and punch flow`

### Task 11: 결과 화면

**Files:** Create: `src/app/punch/result.tsx`, `src/domain/attendance/components/PunchPhoto.tsx`, `src/domain/attendance/components/PunchOutcomeCard.tsx`; Modify: locales

**Interfaces:** Consumes `lastPunch`(Task 7), `scaleBox`(Task 3).

- [ ] **Step 1** — 목업 `capture-result.html` 의 B + 사진 위 이름표. `PunchPhoto`: `expo-image` `contentFit="contain"`, `onLayout` 으로 view 크기를 얻어 `scaleBox(box, photo, view)` 위치에 테두리와 이름표(`이름 · HH:mm 출근|퇴근`)를 그린다. 색: recorded = success, unregistered = warning, failed = error. 이미지를 좌우 반전하지 않는다.
- [ ] **Step 2** — `PunchOutcomeCard`: 카드가 0.25초 간격으로 차례로 올라오고(translateY 30→0, opacity), recorded 카드에는 "출근"/"퇴근" 도장이 scale 3→1 로 찍힌다(easing `cubic-bezier(0.24, 1, 0.4, 1)`, 410ms). unregistered 는 `result.unregistered`("등록되지 않은 얼굴 · 기록하지 않았습니다"), failed 는 `reason` 이 `NO_CLOCK_IN_TODAY` 면 `result.noClockInToday`("오늘 출근 기록이 없습니다"), 아니면 서버 문구. `useReducedMotion()` 이면 애니메이션 없이 최종 상태만.
- [ ] **Step 3** — 5초 남은 시간 막대와 자동 `router.dismissAll()`(첫 화면), 화면 아무 곳이나 누르면 즉시 복귀. `lastPunch` 가 없으면 바로 첫 화면으로. 두 칸 배치는 너비 ≥768, 그 미만은 사진 위·카드 아래.
- [ ] **Step 4: 검증** — 공통 검증. 시뮬레이터에서 `setLastPunch` 에 3명(recorded 2, unregistered 1) 가짜 값을 넣는 임시 버튼으로 가로·세로, light/dark, ko/en, 동작 줄이기 설정을 확인하고 임시 버튼을 지운다. 기기에서 실제 촬영 사진의 테두리가 얼굴에 맞는지 확인(사용자 요청 지점). 한 명만 실패하는 경우의 표시 확인(Review Focus 2).
- [ ] **Step 5: Commit** — `feat: add punch result screen with stamp animation`

### Task 12: 얼굴 등록

**Files:** Modify: `src/app/(tabs)/faces/index.tsx`; Create: `src/app/(tabs)/faces/[userId].tsx`(좁은 화면용 상세), `src/app/face-capture.tsx`(등록용 촬영 + 미리보기. `(tabs)/faces` 와 URL 이 겹치지 않도록 `faces/` 아래에 두지 않는다. param `userId`), `src/domain/faces/components/UserList.tsx`, `src/domain/faces/components/UserFaces.tsx`, `src/domain/faces/components/FaceTile.tsx`, `src/utils/faceError.ts` + `faceError.test.ts`; Modify: locales

**Interfaces:** `faceErrorKey(status?: number): 'faces.error.faceCount' | 'faces.error.duplicate' | 'faces.error.image' | 'faces.error.retry'` — 422→faceCount("얼굴이 한 명만 나오게 찍어 주세요"), 409→duplicate("이미 다른 사람으로 등록된 얼굴입니다"), 400·413→image, 그 외(503·undefined 포함)→retry.

- [ ] **Step 1: 테스트 먼저** — `faceError.test.ts` 에 위 여섯 경우(422, 409, 400, 413, 503, undefined)를 쓰고 FAIL 확인 → 구현 → PASS.
- [ ] **Step 2: 목록 + 상세** — 목업 `face-register.html` 의 A. `UserList`: 검색 입력(300ms debounce → `useUserSummaries({ username })`), `FlashList` 무한 스크롤, 아바타·이름·`소속 · 직급`. 너비 ≥768 이면 왼쪽 목록 + 오른쪽 `UserFaces`, 미만이면 목록만 보이고 탭하면 `faces/[userId]` 로 이동. 선택 전 오른쪽은 안내 문구.
- [ ] **Step 3: `UserFaces`/`FaceTile`** — 이름, "등록된 얼굴 N장", 버튼 "사진에서 선택"(ghost)·"카메라로 촬영"(primary). 타일: `expo-image` + `scaleBox` 로 얼굴 테두리, 등록일(`YYYY.MM.DD`), 삭제 버튼(error 색, 접근성 라벨). `imageUrl`/`box` 가 `null` 이면 자리 표시 아이콘. 삭제는 `Alert.alert` 확인("되돌릴 수 없습니다") 후 `useDeleteFace`.
- [ ] **Step 4: 추가** — 사진첩: `expo-image-picker`(`mediaTypes: 'images'`) → `expo-image-manipulator` 로 JPEG·긴 변 1600px → `useRegisterFace`. 카메라: `/face-capture` 에서 `FaceCamera` 자동 촬영 → Task 5 승인안의 미리보기("등록"/"다시 찍기") → 등록. 실패는 `faceErrorKey(status)` 문구를 화면 안에 보여 준다. 성공하면 목록이 갱신된다.
- [ ] **Step 5: 검증** — 공통 검증. 시뮬레이터: 검색, 선택, 사진첩에서 얼굴 사진 등록·삭제, 얼굴 없는 사진 등록 시 422 문구, light/dark·ko/en·가로/세로. presigned `imageUrl` 이 태블릿에서 열리지 않으면(저장소 주소 접근 불가) 사용자에게 알린다. 기기: 카메라 등록(사용자 요청 지점).
- [ ] **Step 6: Commit** — `feat: add face registration screens`

### Task 13: 프로필

**Files:** Modify: `src/app/(tabs)/profile/index.tsx`, locales

- [ ] **Step 1** — Task 5 승인안. 로그인 계정(이름, userId, 역할), 기존 테마 선택(문구를 i18n 으로, "체크" 텍스트는 Ionicons `checkmark` 로), 앱 버전(`Constants.expoConfig?.version`), 로그아웃 버튼.
- [ ] **Step 2: 검증·Commit** — 공통 검증, light/dark·ko/en 확인. `feat: rebuild profile screen`

### Task 14: 앱 아이콘과 스플래시

**Files:** Create: `assets/brand/icon.svg`(1024, 배경 `#1b1b1b` + 흰 선 + 초록 `#64af4c` 체크), `assets/brand/glyph.svg`(투명 배경 전경), `assets/brand/glyph-mono.svg`; Replace: `assets/images/icon.png`, `android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png`, `splash-icon.png`, `favicon.png`, `assets/expo.icon/`(레이어 svg 와 `icon.json` 의 fill), Modify: `app.config.ts`(splash `backgroundColor: '#1b1b1b'`, adaptiveIcon `backgroundColor: '#1b1b1b'`), `src/shared/loaders/app/AnimateAppLoader.tsx`; Delete: 쓰지 않게 된 Expo 로고 이미지와 `splash-lottie.json`(`login.tsx` 도 같은 그림으로 교체한 뒤)

- [ ] **Step 1** — 그림은 `app-icon.html` 의 `#ga` symbol 경로를 그대로 쓴다(viewBox 0 0 100 100, 선 굵기 5, round cap). Android 적응형 전경은 안전 영역(가운데 66%)에 들어가게 축소한다.
- [ ] **Step 2** — PNG 변환: `rsvg-convert` 가 있으면 그것으로, 없으면 `npx --yes sharp-cli`. 크기: icon 1024, android 전경/배경/단색 512, splash-icon 400, favicon 48.
- [ ] **Step 3** — `AnimateAppLoader` 와 `login.tsx` 의 Lottie 를 `react-native-svg` 로 그린 같은 그림 + 앱 이름으로 바꾼다(페이드아웃은 기존 그대로).
- [ ] **Step 4: 검증** — 변환된 PNG 를 눈으로 확인(Read 로 열기). `npx expo prebuild --clean` 후 iOS·Android 시뮬레이터의 홈 화면 아이콘과 스플래시를 스크린샷으로 확인. 공통 검증.
- [ ] **Step 5: Commit** — `feat: add app icon and splash screen`

### Task 15: 마무리 점검

- [ ] **Step 1** — `AGENTS.md` "Before finishing a branch": `git diff develop...HEAD --name-only`(`develop` 이 없으면 `main`) 로 바뀐 UI 파일을 나열하고 `better-interface` 스킬을 그 화면 범위로 실행한다. `HIGH` 는 고치되 모습이 바뀌는 수정은 먼저 사용자에게 묻는다. 나머지는 목록으로 보고만 한다.
- [ ] **Step 2** — 공통 검증 전체와 `yarn test`. iPad·Android 시뮬레이터에서 light/dark, ko/en, 가로/세로를 화면마다 재확인.
- [ ] **Step 3: 기기 전체 흐름 (사용자 요청 지점)** — iPad 와 Android 태블릿에서: 로그인 → 출근(1명, 여러 명, 미등록 포함) → 방금 기록 반영 → 퇴근 → 출근 기록 없는 사람의 퇴근 실패 표시 → 얼굴 등록·삭제 → 화면이 꺼지지 않음 → 밤새 둔 뒤 다음 날 첫 출근이 로그인 없이 되는지(Review Focus 4).
- [ ] **Step 4** — 스펙의 "구현 중 확인" 항목(탭 위치, gateway 경로, ID 형식, 감지 방식)의 결과가 스펙에 적혀 있는지 확인하고 `docs` 커밋. 이후 `superpowers:finishing-a-development-branch`.
