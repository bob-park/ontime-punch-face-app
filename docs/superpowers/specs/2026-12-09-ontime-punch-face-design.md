# OnTime Punch Face 설계

- 작성일: 2026-12-09
- 브랜치: `feature/checked-in-face`. 별도 브랜치나 worktree 를 만들지 않고 이 브랜치에서 작업한다 **[결정]**.
- 표기: **[결정]** 은 사용자가 대화에서 정한 것, **[제안]** 은 작성자가 정했고 사용자가 아직 명시적으로 확인하지 않은 것이다.

## 1. 의도

출입구에 둔 공용 태블릿 한 대로 임직원 출퇴근을 기록한다. 임직원은 출근 또는 퇴근 버튼을 누르고 카메라를
보기만 하면 되고, 앱이 얼굴을 감지해 자동 촬영하고, 인식 서버가 알려준 사람의 출퇴근을 기록한다.

태블릿은 관리자(매니저 이상) 계정 하나로 로그인해 둔다. 그 계정의 토큰으로 다른 임직원의 출퇴근을 기록하며,
출퇴근 API 가 이를 허용한다는 것은 사용자가 확인했다 **[결정]**.

## 2. 목표 / 비목표 / 실패 조건

**목표**

- 버튼 한 번 + 얼굴 비추기만으로 출근·퇴근 기록
- 한 장에 여러 명이 찍히면 인식된 사람 모두를 한 번에 기록 **[결정]**
- 결과를 사진 위 얼굴 위치·이름·시간, 소리, 애니메이션으로 알려 줌
- 사용자별 얼굴 사진 조회·추가(카메라 촬영 / 사진첩 선택)·삭제
- iPad mini / iPad / iPad Pro, 가로·세로 모두, 그리고 폰까지 반응형 **[결정]**
- iOS 와 Android 모두 실제 사용 대상 **[결정]**. 화면 시안은 iPad 기준으로 정했고 Android 태블릿에도 같은 배치를 쓴다.

**비목표**

- 사진 도용 방지(화면 속 얼굴 비추기). 얼굴 API 가 지원하지 않는다.
- 서버 쪽 권한 강화. 얼굴 API 는 인증이 없고, 역할 제한은 앱 화면만 막는다.
- 얼굴 등록 화면의 PIN 잠금. 사용자가 뺐다 **[결정]**.
- 근무 형태 선택(재택·외근), 출퇴근 이력 조회·수정, 푸시 알림
- 오프라인 기록 후 나중에 전송

**실패 조건 (기술적으로 동작해도 실패)**

- 등록되지 않은 얼굴이나 인식되지 않은 사람의 출퇴근이 기록된다.
- 기록이 실패했는데 성공한 것처럼 보이거나 들린다.
- 다음 사람이 쓰려는데 화면이 결과 화면에 멈춰 있다.

## 3. 제약

- 스택은 템플릿 그대로: Expo SDK 58, React Native 0.88, expo-router, NativeWind, ky + React Query, Zustand.
  규칙은 `AGENTS.md` 와 `docs/agents/` 를 따른다.
- 디자인 시스템은 Astryx (`docs/design/astryx-design.md`). 무채색 강조, 12/16px 모서리, 색은 상태 표시에만.
- 얼굴 API (`ontime-face-recognition-api`)
  - 인증 없음. JPEG/PNG 만, 10MB 이하. HEIC 불가.
  - `POST /faces/recognize` (multipart `image`) → `{faces: [{userUniqueId, similarity, box{x,y,width,height}}]}`.
    미등록은 `userUniqueId` 가 문자열 `"unregistered face"`. `box` 는 EXIF 회전 적용 후 픽셀, 왼쪽 위 기준.
  - `POST /faces` (multipart `user_unique_id`, `image`) → 201. 얼굴이 정확히 1개여야 함(422),
    다른 사용자로 이미 등록된 얼굴이면 409.
  - `GET /faces?userUniqueId=&page=&size=` → Spring `PagedModel` 형태. 항목: `id, userUniqueId, createdAt, box, imageUrl`.
    `imageUrl` 은 1시간짜리 presigned URL 이고 태블릿에서 저장소 주소에 접속할 수 있어야 한다. 옛 등록은 `box`, `imageUrl` 이 `null` 일 수 있다.
  - `DELETE /faces/{id}` → 204, 되돌릴 수 없음.
- 출퇴근 API (`ontime-developer-cli` 의 `attendance.py` 가 쓰는 것과 같은 서버, Bearer 토큰)
  - `POST /v2/attendance/records/clock/in` `{userUniqueId, workType, latitude, longitude}`
  - `POST /v2/attendance/records/clock/out` `{userUniqueId, attendanceRecordId, latitude, longitude}`
  - `GET /v2/attendance/records?userUniqueId=&startDate=&endDate=` → 배열. 항목에 `id`, `workingDate`(YYYY-MM-DD) 가 있다.
  - 에러는 RFC 9457 ProblemDetail (`code`, `detail`).
  - 응답의 나머지 필드는 문서가 없어 알 수 없다. 앱은 `id`, `workingDate` 외의 필드에 의존하지 않는다.
- 인증 서버 (KeyFlow, `~/Downloads/authorization-server-apis.json`)
  - OAuth 2.0 Authorization Code + PKCE. scope: `openid`, `profile`, `users:read:summary` **[결정]**.
  - `GET /v1/users/summaries?username=&isDeleted=&page=&size=&sort=` (기본 size 25), `GET /v1/users/{id}/summary`
    → `id, userId, username, position, groups, role …`. `GET /v1/users/{id}/avatar` 는 공개.
  - 얼굴 API 의 `userUniqueId` = 출퇴근 API 의 `userUniqueId` = 인증 서버 사용자 `id` (= userinfo 의 `sub`).
- 사용자 ID 는 64비트 정수 범위(예: `1119240219726532608`)라 JS number 로 바꾸면 값이 깨진다.
  앱은 끝까지 문자열로 다루고 JSON 에도 문자열로 보낸다. 출퇴근 API 가 문자열 ID 를 받는지는 구현 첫 단계에서 실제 호출로 확인한다.
- 호스트 **[결정]**: 인증 서버는 `https://auth.keyflow-dev.com` (`/oauth2/*`, `/userinfo`), API 는 `https://auth.keyflow-dev.com/api`.
  사용자 조회, 출퇴근, 얼굴 API 가 모두 이 주소의 gateway 뒤에 있다 **[결정]**. 따라서 호스트 환경 변수는
  `EXPO_PUBLIC_API_HOST` 하나만 쓰고, 얼굴 API 용 별도 호스트나 별도 ky 인스턴스는 두지 않는다.
  gateway 에서 얼굴 API 의 정확한 경로(`/api/faces` 로 추정 **[제안]**)는 구현 첫 단계에서 실제 호출로 확인한다.
  gateway 를 거치는 모든 API 호출(얼굴 API 포함)에는 OAuth 2.0 으로 받은 access token 을
  `Authorization: Bearer <access token>` 헤더로 넣는다 **[결정]**.
- secret 파일(`.env` 등)은 agent 가 수정하지 않는다. 필요한 환경 변수는 사용자가 넣는다(8절).

- 테스트 호출 **[결정]**: `auth.keyflow-dev.com` 에 실제 출근 기록 생성, 얼굴 등록·삭제 같은 테스트 호출을 agent 가 직접 해도 된다.
  출퇴근 기록은 지울 방법이 없으므로 확인에 필요한 최소 횟수만 호출한다.

## 4. 접근 방법

"얼굴이 잡히면 자동 촬영"을 어디서 판단하느냐가 유일하게 갈리는 지점이었다.

| 방법 | 내용 | 얻는 것 | 잃는 것 |
| --- | --- | --- | --- |
| 1. 기기 실시간 감지 | `react-native-vision-camera`(5.0.10 이상) + `react-native-vision-camera-face-detector` + `react-native-nitro-modules` | 즉각 반응, 안내선 실시간 피드백, 얼굴 없을 때 서버 호출 없음 | 네이티브 의존성 3개, RN 0.88 빌드 미확인, 기기와 서버의 감지 결과가 엇갈릴 수 있음 |
| 2. 서버 감지 | `expo-camera` 로 1초쯤마다 촬영해 `/faces/recognize` 로 전송 | 의존성 최소, 감지·인식 엇갈림 없음 | 1~2초 지연, 실시간 피드백 없음, 카메라가 켜진 동안 계속 호출 |
| 3. 직접 네이티브 모듈 | Apple Vision / ML Kit 직접 연결 | 방법 1과 같음 | 작업량 최대 |

**선택: 방법 1** **[결정]**. 요구사항이 "얼굴이 인식되면 자동으로 사진이 찍히는 기능"이고 출입구에서는 즉각 반응이 중요하다.
구현의 **첫 단계**는 이 라이브러리들이 이 프로젝트에서 빌드되고 실제 기기에서 얼굴을 감지하는지 확인하는 것이다.
안 되면 방법 2로 전환한다 **[결정]**. 화면과 나머지 흐름은 두 방법에서 같다.
확인은 iOS 와 Android 양쪽에서 한다. 한쪽에서만 되면 두 플랫폼 모두 방법 2를 쓴다 **[제안]** (감지 방식을 플랫폼별로 따로 유지하지 않기 위해서다).

## 5. 화면

목업: `.superpowers/brainstorm/35126-1796796956/content/` 의 `home-final.html`, `capture-result.html`, `face-register.html`.

### 5.1 내비게이션

- 탭 3개: 출퇴근(시계 아이콘) / 얼굴 등록(얼굴 인식 틀 아이콘) / 프로필(사람 아이콘) **[결정]**. iOS 는 기존 `NativeTabs` 를 유지한다.
- 템플릿의 schedule, notification 탭과 푸시 알림 관련 코드(`NotificationProvider`, `domain/notifications`,
  로그아웃 시 알림 해제 호출)는 제거한다 **[제안]**. 이 앱에 푸시가 없고, 남겨 두면 Firebase 설정 파일이 빌드에 필요해진다.
- Android 는 템플릿의 JS 탭(`_layout.tsx`)을 유지하고 같은 세 탭과 아이콘을 넣는다.
- 촬영 화면과 결과 화면은 탭 밖의 전체 화면이다.
- 사용자는 탭을 화면 아래에 두길 원한다 **[결정]**. 최근 iPadOS 는 네이티브 탭을 기본으로 위에 띄우므로, 아래 고정이
  가능한지 구현 중 확인하고 안 되면 사용자에게 묻는다.

### 5.2 로그인 / 권한 없음

- 로그인 화면은 템플릿 그대로, 앱 이름과 scope 만 바꾼다.
- 로그인 후 userinfo 의 `role` 이 `ROLE_ADMIN` 또는 `ROLE_MANAGER` 가 아니면 "관리자 권한이 없습니다" 화면만 보여 주고,
  그 화면에 로그아웃 버튼을 둔다 **[결정]**. 탭과 다른 화면에는 들어갈 수 없다. 앱을 다시 켤 때도 같은 검사를 한다.

- 무인 태블릿이므로 세션 처리를 템플릿과 다르게 한다 **[제안]**. 템플릿의 `AuthProvider` 는 토큰 갱신이나 userinfo 조회가
  한 번만 실패해도(일시적인 네트워크 오류 포함) 로그아웃시킨다. 이 앱에서는 네트워크 오류는 로그인 상태를 유지한 채 재시도하고,
  서버가 인증 실패(401, `invalid_grant`)라고 답했을 때만 로그인 화면으로 보낸다. 로그인 화면에는 "관리자가 다시 로그인해야 합니다" 안내를 띄운다.
- 앱이 켜져 있는 동안 화면이 꺼지지 않게 한다(`expo-keep-awake`) **[제안]**.

### 5.3 출퇴근 (첫 화면)

세 영역 **[결정]**:

- 정보: 큰 시계(초 단위), 날짜, 현재 위치(주소), 로그인 계정(이름·역할)
- 버튼: 출근(강조색 채움), 퇴근(surface + 테두리). 각각 아이콘 포함. 최대한 크게.
- 방금 기록: 이 태블릿에서 찍힌 최근 기록 목록(아바타, 이름, 시간, 출근/퇴근 배지)

반응형 **[결정: 가로·세로·여러 크기 지원 / 제안: 구체 기준]**: 너비 1024 이상은 세 칸, 768~1023 은 두 칸(위에 정보+버튼, 아래에 방금 기록),
768 미만은 한 줄로 쌓고 스크롤. 고정 px 폭 대신 flex 비율을 쓴다. `app.config.ts` 의 `orientation` 을 `'default'` 로 바꾼다.

- 현재 위치는 좌표를 `expo-location` 의 역지오코딩으로 주소로 바꿔 보여 준다 **[결정]**. 실패하면 좌표를 보여 준다 **[제안]**.
- 방금 기록은 기기에 저장한다(Zustand persist, 최근 20건) **[제안]**. 서버에 전체 사용자 기록 조회가 없기 때문이다.
  다른 경로로 찍은 기록은 나오지 않는다.

### 5.4 촬영

- 출근 또는 퇴근 버튼 → 전면 카메라 전체 화면. 왼쪽 위에 취소 버튼과 출근/퇴근 표시, 아래에 안내 문구.
- 얼굴이 감지되면 안내선이 초록색으로 바뀌고 자동 촬영한다. 수동 셔터는 없다.
- 촬영 조건은 조정 가능한 상수로 둔다 **[제안]**: 얼굴이 일정 크기 이상으로 약 0.5초 유지되면 촬영.
  실제 기기와 거치 위치에서 맞춰야 하는 값이다.
- 30초 동안 얼굴이 없으면 첫 화면으로 돌아간다 **[제안]**.
- 촬영 후에는 "확인 중" 표시를 띄우고 카메라 감지를 멈춘다(중복 촬영 방지).

### 5.5 결과

구성 **[결정]**: 왼쪽에 찍힌 사진, 오른쪽에 사람별 카드.

- 사진: 얼굴마다 테두리(성공 초록, 미등록·실패 노랑/빨강)와 이름·시간 표.
  서버로 보낸 바로 그 이미지를 보여 주고, `box` 픽셀 좌표를 표시 크기에 비례해 옮긴다(좌우 반전 금지).
- 카드: 한 장씩 올라오며 성공한 사람에게는 "출근"/"퇴근" 도장이 찍히는 애니메이션 **[결정]**.
  미등록 얼굴은 "기록하지 않았습니다", 실패한 사람은 이유(예: "오늘 출근 기록이 없습니다")를 보여 준다.
- 소리: API 요청이 끝나면 재생한다 **[결정]**. 한 명이라도 성공하면 성공음, 아무도 성공하지 못하면 실패음 **[제안]**. `expo-audio` 사용.
- 몇 초 뒤 자동으로 첫 화면으로 돌아간다(남은 시간 막대 표시). 화면을 누르면 바로 돌아간다 **[제안]**. 기본 5초, 상수.
- 애니메이션은 `react-native-reanimated` 로 만들고 OS 의 "동작 줄이기" 설정을 따른다.

### 5.6 얼굴 등록

구성 **[결정]**: 왼쪽 사용자 목록 + 오른쪽 선택한 사용자의 얼굴 사진. 좁은 화면(768 미만)에서는 목록 → 상세 두 화면.

- 목록: `/v1/users/summaries` (삭제되지 않은 사용자), 이름 검색, 무한 스크롤. 아바타·이름·소속·직급.
- 상세: 그 사용자의 등록 사진 격자. 사진마다 얼굴 위치 테두리(`box`), 등록 날짜, 삭제 버튼.
  `box` 나 `imageUrl` 이 없는 옛 등록은 자리 표시 그림으로 보여 주고 삭제는 가능하게 한다.
- 추가: "카메라로 촬영" / "사진에서 선택" 두 버튼 **[결정]**. 올리기 전에 JPEG 로 바꾸고 10MB 이하로 줄인다.
  카메라 촬영은 5.4 의 카메라 화면을 재사용하되 촬영 후 미리보기에서 "등록"을 눌러야 올라간다 **[제안]**.
- 삭제: 되돌릴 수 없으므로 확인 창을 띄운다 **[제안]**.
- 에러 문구: 422 얼굴 수 → "얼굴이 한 명만 나오게 찍어 주세요", 409 → "이미 다른 사람으로 등록된 얼굴입니다",
  400/413 → 이미지 형식·크기 안내, 503/네트워크 → 다시 시도 안내.

### 5.7 프로필

로그인 계정 정보와 로그아웃 버튼. 템플릿의 테마·언어 설정이 있으면 유지한다.

### 5.8 목업이 없는 화면

권한 없음, 프로필, 등록 미리보기, 좁은 화면(768 미만)·폰 배치는 아직 목업이 없다. `AGENTS.md` 규칙(목업 3개 이상)에 따라
해당 화면을 코딩하기 전에 목업 승인 단계를 한 번 거친다 **[제안]**. 계획에 이 단계를 넣는다.

승인 결과 (2026-12-09, 시안 `docs/superpowers/mockups/remaining-screens.html`) **[결정]**:

- 권한 없음 — 1B: 가운데 카드에 아이콘·제목·설명, 로그인한 계정(이름·아이디·역할), 로그아웃 버튼.
- 프로필 — 2B: 왼쪽 계정 카드(아바타·이름·아이디·역할 배지·로그아웃), 오른쪽 설정(테마 세 칸 버튼, 앱 버전). 768 미만은 위아래로 쌓는다.
- 등록 미리보기 — 3B: 왼쪽 촬영 사진, 오른쪽 등록 대상(아바타·이름·소속/직급)과 "등록"/"다시 찍기". 768 미만은 위아래로 쌓는다.
- 좁은 화면 출퇴근 — 4A: 시계 → 위치 → 출근 → 퇴근 → 방금 기록 순으로 쌓고 길면 스크롤.
- 좁은 화면 얼굴 등록 — 목록에서 사람을 누르면 상세 화면으로 이동.

## 6. 출퇴근 기록 흐름

1. 버튼을 누를 때 위치를 가져온다. 위치 권한이 없거나 좌표를 못 얻으면 기록하지 않고 안내한다 **[제안]**
   (API 가 좌표를 요구하고, 임의 좌표를 넣으면 기록이 거짓이 된다).
2. 촬영한 JPEG 를 `/faces/recognize` 로 보낸다.
3. 응답의 각 얼굴:
   - `"unregistered face"` → 기록하지 않음.
   - 등록된 사용자 → 이름을 `/v1/users/{id}/summary` 로 조회(React Query 캐시). 조회 실패 시 ID 를 대신 표시.
4. 등록된 사용자마다 독립적으로 기록한다. 한 명의 실패가 다른 사람을 막지 않는다.
   - 출근: `clock/in`, `workType` 은 항상 `OFFICE` **[제안]**.
   - 퇴근: 그 사용자의 오늘 기록을 조회해 `workingDate` 가 오늘인 것 중 마지막 `id` 로 `clock/out`.
     없으면 "오늘 출근 기록이 없습니다" 로 실패 처리. ("오늘"은 기기 로컬 날짜.)
5. 표시하는 시간은 요청을 보낸 기기 시각이다 **[제안]** (서버 응답의 시간 필드를 모른다).
6. 성공한 사람을 방금 기록에 추가하고, 소리와 결과 화면을 보여 준다.
7. 얼굴이 하나도 없거나 인식 요청 자체가 실패하면 실패음과 함께 안내하고 첫 화면으로 돌아간다. 자동 재시도는 하지 않는다.
8. 같은 사람이 연달아 두 번 찍는 경우는 서버 응답을 그대로 따른다(서버가 거절하면 실패로 표시).

## 7. 앱 설정 변경

- 이름 `OnTime Punch Face`, iOS bundle identifier `org.bobpark.ontime-punch-face-app` **[결정]**.
- Android package 는 하이픈을 쓸 수 없어 `org.bobpark.ontimepunchfaceapp` **[제안]**.
- 푸시 알림을 제거하므로 `app.config.ts` 의 Android `googleServicesFile` 설정도 뺀다 **[제안]**.
- slug `ontime-punch-face-app`, scheme `ontimepunchface` **[제안]**. `AuthProvider` 의 scheme 기본값과 store 이름도 맞춘다.
- 권한: 카메라, 위치(사용 중), 사진첩. 권한 문구는 ko/en. 마이크(`expo-audio` 녹음) 권한은 필요 없으므로 요청하지 않는다.
- 추가 의존성: `react-native-vision-camera`, `react-native-vision-camera-face-detector`, `react-native-nitro-modules`,
  `expo-image-picker`, `expo-keep-awake`, 필요 시 `expo-image-manipulator`. (방법 2로 전환하면 앞의 셋 대신 `expo-camera`.)
- 앱 아이콘과 스플래시를 새로 만든다 **[결정]**. 그림은 목업 `app-icon.html` 의 A 안이다 **[결정]**:
  카메라 틀(모서리 괄호) 안의 웃는 얼굴 + 오른쪽 아래 초록(`#64af4c`) 체크 배지. 어두운 배경(`#1b1b1b`)에 흰 선.
  - 아이콘: iOS(`assets/expo.icon`, `assets/images/icon.png`), Android 적응형(전경·배경·단색), 웹 파비콘을 교체한다.
  - 스플래시: 템플릿의 파란 배경(`#208AEF`)과 Expo 로고를 어두운 배경(`#1b1b1b`) + 선택한 그림으로 바꾼다 **[제안]**.
    `AnimateAppLoader` 의 로딩 애니메이션도 같은 그림으로 맞춘다 **[제안]**.
  - 원본은 SVG 로 저장소에 두고 PNG 는 거기서 뽑는다.
- EAS `projectId` 는 사용자가 새 값으로 바꿔 커밋했다(`caab6f0`).

## 8. 사용자가 해야 하는 일

- `.env` 의 `EXPO_PUBLIC_API_HOST` 와 `AUTHORIZATION_HOST` 가 `https://auth.keyflow-dev.com` 을,
  `AUTHORIZATION_CLIENT_*` 가 이 앱용 클라이언트를 가리키는지 확인.
- 인증 서버의 클라이언트에 scope `users:read:summary` 와 redirect URI(`ontimepunchface://callback`),
  post-logout redirect URI(`ontimepunchface://login`) 등록.
- 태블릿 네트워크에서 얼굴 API, 사진 저장소(presigned URL 주소), 출퇴근 API, 인증 서버에 접속 가능한지 확인.
- 얼굴 API 의 `MATCH_THRESHOLD` 조정(기본 0.8 은 같은 사람의 다른 사진을 미등록으로 본 사례가 있다).

## 9. 구현자에게 맡기는 것

- 파일 배치와 도메인 분할(`docs/agents/structure.md` 기준. 예: `domain/faces`, `domain/attendance`, `domain/users`).
- 효과음 파일(라이선스 문제 없는 짧은 성공음·실패음)과 아이콘 선택.
- 감지 안정화 방식, 이미지 리사이즈 수치, 애니메이션 세부, 로딩·빈 상태·에러 상태 UI.
- i18n 키(ko/en), light/dark 대응, Astryx 상태 색 토큰을 `global.css` 에 추가하는 일.
- 검증 방법. 이 저장소에는 테스트 러너가 없다. Quality Gate 는 `yarn lint`, `yarn prettier`, 기기 확인이다.
  얼굴 감지는 iOS 시뮬레이터에서 동작하지 않으므로 실제 iPad 확인이 필요하다.
  Android 도 실제 기기(또는 카메라가 연결된 에뮬레이터)에서 확인한다. 기기 설치와 확인을 누가 하는지는 정해지지 않았으므로,
  계획에서 기기 확인 단계는 사용자에게 요청하는 지점으로 둔다.
  좌표 변환과 "오늘 기록 고르기" 같은 순수 로직은 `src/utils/` 에 두고 최소한의 실행 가능한 검사를 남긴다.

## 10. 알려진 위험

- VisionCamera 5 + 얼굴 감지 플러그인이 Expo 58 / RN 0.88 에서 빌드되지 않을 수 있다 → 첫 단계에서 확인, 방법 2로 전환.
- 출퇴근 API 가 문자열 ID 를 거절할 수 있다 → 첫 단계에서 실제 호출로 확인.
- 역할 제한은 화면만 막는다. 얼굴 API 는 누구나 호출할 수 있다.
- 얼굴 등록 화면에 잠금이 없어, 로그인된 태블릿 앞에 선 사람은 누구나 얼굴 사진을 보고 지울 수 있다(사용자가 알고 선택).
- 잘못 인식되면 다른 사람의 출퇴근이 확인 절차 없이 기록된다(임계값 조정으로 완화).
