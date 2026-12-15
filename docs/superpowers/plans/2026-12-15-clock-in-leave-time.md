# 출근 결과 화면의 퇴근 예상 시간 크게 보이기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 출근이 기록되면 결과 화면에 퇴근 예상 시간을 큰 카드로 보여 주고, 숫자 롤링 + 컨페티 효과를 넣는다.

**Architecture:** 판정과 시간 계산은 `src/utils/punch.ts` 의 순수 함수로 두고 `node --test` 로 검증한다. 화면은 새 컴포넌트 `LeaveTimeCard` 하나(롤링·컨페티 포함)를 `src/app/punch/result.tsx` 의 제목과 사람 카드 목록 사이에 끼운다. 애니메이션은 기존 `PunchOutcomeCard` 와 같은 `react-native-reanimated` shared value 방식이다.

**Tech Stack:** Expo / React Native, react-native-reanimated 4, NativeWind, react-i18next, dayjs, node:test.

**Spec:** `docs/superpowers/specs/2026-12-15-clock-in-leave-time-design.md`

## Global Constraints

- 브랜치 `feature/clock-in-leave-time`. `main` 직접 push 금지, 커밋 prefix 는 `feat/fix/test/docs/refactor`.
- 새 의존성을 추가하지 않는다 (`package.json` 변경 없음).
- 효과 전체가 약 2.2초 안에 끝난다 (자동 복귀 `AUTO_RETURN_MS` 5초는 바꾸지 않는다).
- `useReducedMotion()` 이 참이면 롤링·커짐·컨페티 없이 최종 시간을 바로 보여 준다.
- 색은 hex 를 직접 쓰지 않고 테마 클래스를 `light + dark:…-dark` 쌍으로 쓴다. 제목 굵기는 600(`font-semibold`).
- 퇴근 결과 화면, 실패·미등록·건너뜀 카드, 소리·진동, "한 번에 한 명" 규칙은 바꾸지 않는다.
- 문구는 `ko.json` / `en.json` 둘 다 추가한다.
- 컴포넌트는 `docs/agents/conventions/react-sections.md` 의 섹션 주석(`// state`, `// hooks`, `// useEffect`) 순서를 따른다.

## Review Focus

1. `leaveWorkAt` 을 읽을 수 없는 값으로 받으면 → 큰 카드를 띄우지 않고 화면은 지금과 같다 ("Invalid Date" 가 64pt 로 뜨면 안 된다). → Task 1 테스트.
2. `leaveWorkAt` 이 출근 시각보다 이르거나 같으면 → 시간은 보여 주되 "x 뒤" 는 붙이지 않는다. → Task 1 테스트(`minutesBetween` 이 0), Task 2 확인.
3. 서버 시각에 마이크로초가 붙어 오면 (`2026-12-15T18:02:00.123456`) → 정상으로 읽는다. → Task 1 테스트.
4. 퇴근(`OUT`) 응답에 `leaveWorkAt` 이 있어도 → 큰 카드를 띄우지 않는다 (조기 퇴근 카드와 겹친다). → Task 1 테스트.
5. 효과가 도는 중에 화면을 눌러 돌아가면 → 경고·크래시 없이 나간다. → Task 2 시뮬레이터 확인.

---

### Task 1: 큰 카드 판정과 남은 시간 계산

**Files:**

- Modify: `src/utils/punch.ts`
- Test: `src/utils/punch.test.ts`

**Interfaces:**

- Produces:
  - `minutesBetween(from: string, to: string): number` — `to - from` 을 분으로(내림). 0 이하이거나 어느 쪽이든 읽을 수 없으면 0.
  - `leaveTimeFor(kind: PunchKind, outcomes: PunchOutcome[]): string | undefined` — `kind === 'IN'` 이고 `recorded` 이면서 `leaveWorkAt` 이 읽을 수 있는 시각인 첫 결과의 `leaveWorkAt`. 없으면 `undefined`.

- [ ] **Step 1: 실패하는 테스트 작성** (`src/utils/punch.test.ts` 끝에 추가, 기존 파일의 `face(userUniqueId)` 헬퍼를 쓴다)

```ts
test('minutesBetween: 출근부터 퇴근 예상까지의 분', () => {
  assert.equal(minutesBetween('2026-12-15T09:02:00', '2026-12-15T18:02:00'), 540);
  assert.equal(minutesBetween('2026-12-15T09:02:30', '2026-12-15T18:02:00'), 539);
  assert.equal(minutesBetween('2026-12-15T09:02:00.123456', '2026-12-15T18:02:00.654321'), 540);
  assert.equal(minutesBetween('2026-12-15T18:02:00', '2026-12-15T09:02:00'), 0);
  assert.equal(minutesBetween('2026-12-15T09:02:00', '2026-12-15T09:02:00'), 0);
  assert.equal(minutesBetween('2026-12-15T09:02:00', 'not a date'), 0);
});

test('leaveTimeFor: 출근이 기록되고 퇴근 예상 시간이 있을 때만', () => {
  const me = face('u1');
  const recorded = { face: me, status: 'recorded', leaveWorkAt: '2026-12-15T18:02:00' } as const;

  assert.equal(leaveTimeFor('IN', [{ face: me, status: 'skipped' }, recorded]), '2026-12-15T18:02:00');
  assert.equal(leaveTimeFor('OUT', [recorded]), undefined);
  assert.equal(leaveTimeFor('IN', [{ face: me, status: 'recorded' }]), undefined);
  assert.equal(leaveTimeFor('IN', [{ face: me, status: 'recorded', leaveWorkAt: 'not a date' }]), undefined);
  assert.equal(leaveTimeFor('IN', [{ face: me, status: 'failed', reason: 'X' }]), undefined);
  assert.equal(leaveTimeFor('IN', []), undefined);
});
```

- [ ] **Step 2: 실패 확인**

Run: `yarn test`
Expected: FAIL — `minutesBetween` / `leaveTimeFor` 가 export 되지 않음.

- [ ] **Step 3: `src/utils/punch.ts` 에 두 함수 구현**

기존 비공개 `toMillis` 를 쓴다. `earlyLeaveMinutes` 의 계산부는 `minutesBetween(outcome.clockOutTime, outcome.leaveWorkAt)` 로 바꿔 중복을 없앤다(동작은 같아야 하고 기존 테스트가 그대로 통과해야 한다).

- [ ] **Step 4: 통과 확인**

Run: `yarn test`
Expected: PASS (기존 테스트 포함 전부).

- [ ] **Step 5: 커밋**

```bash
git add src/utils/punch.ts src/utils/punch.test.ts
git commit -m "feat: 출근 결과의 퇴근 예상 시간 판정과 남은 시간 계산 추가"
```

---

### Task 2: 퇴근 시간 큰 카드 (롤링 + 컨페티) 와 결과 화면 연결

**Files:**

- Create: `src/domain/attendance/components/LeaveTimeCard.tsx`
- Modify: `src/app/punch/result.tsx` (제목 `Text` 와 `ScrollView` 사이)
- Modify: `src/domain/attendance/components/PunchOutcomeCard.tsx` (`message` 의 `kind === 'IN' && leaveAt` 분기, `earlyDuration` 계산부)
- Modify: `src/shared/i18n/locales/ko.json`, `src/shared/i18n/locales/en.json` (`result` 아래)

**Interfaces:**

- Consumes: Task 1 의 `minutesBetween`, `leaveTimeFor`.
- Produces:
  - `LeaveTimeCard({ at, leaveAt }: Readonly<{ at: string; leaveAt: string }>)` — default export. `at` 은 출근 시각(`lastPunch.at`), `leaveAt` 은 퇴근 예상 시각.
  - `PunchOutcomeCard` 의 새 선택 prop `hideLeave?: boolean` — 참이면 출근 카드 문구에서 "· 퇴근 예상 HH:mm" 을 빼고 `punchedAt(at)` 만 보여 준다.

- [ ] **Step 1: 문구 추가**

| 키                  | ko                 | en                   |
| ------------------- | ------------------ | -------------------- |
| `result.leaveTitle` | `오늘의 퇴근 시간` | `Today's leave time` |
| `result.leaveIn`    | `{{duration}} 뒤`  | `in {{duration}}`    |

- [ ] **Step 2: `LeaveTimeCard.tsx` 작성**

배치(위에서 아래, 가운데 정렬): `bg-surface dark:bg-surface-dark rounded-container items-center gap-1.5 p-4`

1. 라벨 `t('result.leaveTitle')` — `text-content-secondary dark:text-content-secondary-dark text-sm font-medium`
2. 시간 `HH:mm` — 글자 64pt, `lineHeight` 70, `font-semibold`, `fontVariant: ['tabular-nums']`, `text-content dark:text-content-dark`
3. 보조 문구 — `${t('result.punchedAt', { time: HH:mm(at), kind: t('punch.in') })} · ${t('result.leaveIn', { duration })}`.
   `duration` 은 `minutesBetween(at, leaveAt)` 를 `result.hours` / `result.minutes` 로 만든 "x시간 x분"이다. 이 조립은 지금
   `PunchOutcomeCard` 의 `earlyDuration` 에 있으므로 그 다섯 줄을 `LeaveTimeCard.tsx` 에서
   `export function formatDuration(minutes: number, t: TFunction): string` 로 빼고 `PunchOutcomeCard` 도 그것을 쓰게 한다.
   분이 0 이면 "· x 뒤" 없이 출근 문구만 보여 준다.

롤링:

- 네 자리 각각은 높이 70 짜리 창(`overflow: hidden`) 안에 `0…9 0…9` 스무 줄을 세로로 쌓은 `Animated.View` 다. 콜론은 고정 `Text`.
- 자리 `i` 의 `translateY` 는 `-from[i] * 70` 에서 `-(10 + to[i]) * 70` 으로 간다 (`from` = `at` 의 `HHmm`, `to` = `leaveAt` 의 `HHmm`).
- `withDelay(i * 90, withTiming(…, { duration: 1100, easing: Easing.bezier(0.24, 1, 0.4, 1) }))`.
- 멈춘 뒤(1100 + 270ms) 시간 전체 `scale` 이 `1 → 1.14 → 1`, 합쳐 400ms.

컨페티 (같은 파일 안의 작은 컴포넌트):

- 조각 28개, 7×11, radius 2, `position: absolute`, 시작점은 시간 글자의 가운데. 감싸는 `View` 는 `pointerEvents="none"` 이고 카드는 `overflow` 를 자르지 않는다.
- 색 클래스 네 가지를 번갈아 쓴다: `bg-success dark:bg-success-dark`, `bg-info dark:bg-info-dark`, `bg-warning dark:bg-warning-dark`, `bg-error dark:bg-error-dark`.
- 조각 `n` 의 각도는 `n / 28 * 2π`, 거리는 60~140 사이 난수, 회전은 ±360° 난수. 난수는 `useState` 초기값으로 한 번만 뽑는다.
- 진행값 하나(`0 → 1`, 1100ms, 1370ms 뒤 출발)로 모든 조각을 움직인다: 위치 `(cos·d·p, sin·d·p + 50·p)`, 회전 `r·p`, 불투명도 `1 - p`. 출발 전에는 불투명도 0.

동작 줄이기: `useReducedMotion()` 이 참이면 shared value 를 처음부터 끝값으로 두고 `useEffect` 에서 아무것도 시작하지 않으며 컨페티를 그리지 않는다.

접근성: 카드 `View` 에 `accessible` 과 `accessibilityLabel={`${t('result.leaveTitle')} ${HH:mm}`}` 를 주어 굴러가는 중간 숫자가 따로 읽히지 않게 한다.

- [ ] **Step 3: `result.tsx` 에 연결**

`const leaveAt = leaveTimeFor(lastPunch.kind, lastPunch.outcomes);` 를 구하고, 제목 `Text` 바로 아래에 `{leaveAt && <LeaveTimeCard at={lastPunch.at} leaveAt={leaveAt} />}` 를 둔다. `PunchOutcomeCard` 에는 `hideLeave={!!leaveAt}` 를 넘긴다.

- [ ] **Step 4: `PunchOutcomeCard` 에 `hideLeave` 반영**

`message` 의 `kind === 'IN' && leaveAt` 분기를 `kind === 'IN' && leaveAt && !hideLeave` 로 바꾼다. 다른 분기는 건드리지 않는다.

- [ ] **Step 5: 정적 검사**

Run: `yarn test && yarn lint && yarn prettier && npx tsc --noEmit`
Expected: 테스트 PASS, lint·tsc 오류 0, prettier 가 바꾼 파일이 있으면 함께 커밋.

- [ ] **Step 6: 시뮬레이터 확인** (`docs/agents/workflows/dev-env.md`)

실제 출근이 어려우면 `result.tsx` 에서 `lastPunch` 를 임시 값으로 덮어 확인하고, 커밋 전에 반드시 되돌린다.

- 아이폰 세로, 아이패드 가로 각각에서 큰 카드가 제목과 사람 카드 사이에 뜨고 목업 B 와 같은 인상이다.
- 숫자가 출근 시각에서 퇴근 예상 시각으로 굴러 멈추고, 멈출 때 색종이가 터지며 2.2초쯤에 끝난다.
- 사람 카드에는 "09:02 출근" 만 남는다.
- 라이트/다크, ko/en 에서 글자가 잘리거나 겹치지 않는다.
- 기기 "동작 줄이기" 를 켜면 효과 없이 최종 시간이 바로 보인다.
- 효과 도중 화면을 눌러 돌아가도 경고·크래시가 없다.
- 퇴근 결과, 실패(이미 출근함), 미등록 얼굴 결과 화면은 전과 같다.

- [ ] **Step 7: 커밋**

```bash
git add src/domain/attendance/components/LeaveTimeCard.tsx src/domain/attendance/components/PunchOutcomeCard.tsx src/app/punch/result.tsx src/shared/i18n/locales/ko.json src/shared/i18n/locales/en.json
git commit -m "feat: 출근 결과 화면에 퇴근 예상 시간을 큰 카드와 롤링·컨페티 효과로 표시"
```

---

### Task 3: 브랜치 마무리 전 UI 리뷰

**Files:** Task 2 가 바꾼 UI 파일만 (`git diff main...HEAD --name-only`).

- [ ] **Step 1:** `better-interface` 스킬을 이 브랜치가 바꾼 화면(출근 결과 화면)으로 한정해 실행한다. 스킬이 없으면 건너뛰지 말고 멈춰서 사용자에게 알린다.
- [ ] **Step 2:** `HIGH` finding 만 고친다. UI 의 모습(토큰·색·레이아웃·문구)을 바꾸는 수정은 먼저 사용자에게 묻는다. 나머지는 목록으로 보고만 한다.
- [ ] **Step 3:** 고친 것이 있으면 Task 2 의 Step 5~6 을 다시 돌리고 `fix:` 로 커밋한다.
- [ ] **Step 4:** `superpowers:finishing-a-development-branch` 로 넘어간다 (PR base 는 `main`).
