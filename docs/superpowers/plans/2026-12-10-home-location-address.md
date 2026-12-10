# 출퇴근 화면 위치 카드 주소 표시 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 홈 화면 위치 카드가 GPS 좌표 없이 주소만 보여주고, 동 중복을 없애고, 주소를 못 불러오면 "위치를 알 수 없습니다"를 보여준다.

**Architecture:** 주소 조립은 순수 함수로 `src/utils/address.ts` 에 두어 `node --test` 로 검증한다. `useCurrentLocation` 은 `address` 를 `undefined`(아직 모름) / `null`(변환 실패) / 문자열로 내보내고, 홈 화면은 그 값만 보고 문구를 고른다.

**Tech Stack:** Expo, expo-location, TypeScript, react-i18next, `node --test`

**Spec:** `docs/superpowers/specs/2026-12-10-home-location-address-design.md`

## Global Constraints

- 현재 브랜치(`main`)에서 작업한다. push 하지 않는다.
- 새 번역 키 없음. `home.locationLoading`, `home.locationUnknown` 만 쓴다.
- 출퇴근 요청에 쓰는 좌표, 권한/차단 처리, 버튼 활성 조건(`locationBlocked`)은 바꾸지 않는다.
- 레이아웃/색상/클래스 변경 없음. 주소 변환 재시도 없음.
- 스펙과 다른 점 하나: 스펙은 `toAddress` 를 훅 파일에서 export 한다고 했지만, `yarn test` 는
  `src/utils/**/*.test.ts` 만 돌리고 훅 파일은 `expo-location` 을 import 해서 node 에서 못 읽는다.
  그래서 함수를 `src/utils/address.ts` 의 `formatAddress` 로 옮긴다.

## Review Focus

- 나중 변환이 실패해도 먼저 받은 주소가 지워지지 않는다(마지막 위치 → 현재 위치로 두 번 변환된다).
- 변환 결과가 빈 배열이면(바다 한가운데 등) 실패와 같이 `null` 이 된다.
- 위치가 `denied`/`unavailable` 이면 주소 상태와 무관하게 `home.locationUnknown` 이다.
- 도로명 주소(`테헤란로 152`)에서는 동이 지워지지 않는다 — Task 1 테스트로 고정.
- 시/도와 시 이름이 같은 지역(서울)의 기존 중복 제거가 유지된다 — Task 1 테스트로 고정.

---

### Task 1: `formatAddress` 순수 함수

**Files:**
- Create: `src/utils/address.ts`
- Test: `src/utils/address.test.ts`

**Interfaces:**
- Produces:

```ts
export interface AddressPlace {
  region?: string | null;
  city?: string | null;
  district?: string | null;
  street?: string | null;
  streetNumber?: string | null;
  name?: string | null;
}

export function formatAddress(place?: AddressPlace): string | undefined;
```

- [ ] **Step 1: 실패하는 테스트 작성** (`src/utils/punch.test.ts` 와 같은 import/작성 방식)

```ts
test('지번이 동을 포함하면 동을 한 번만 쓴다', () => {
  assert.equal(
    formatAddress({ region: '서울특별시', city: '서울특별시', district: '역삼동', name: '역삼동 736-1' }),
    '서울특별시 역삼동 736-1',
  );
  assert.equal(
    formatAddress({ region: '서울특별시', city: '강남구', district: '역삼동', street: '역삼동', streetNumber: '736-1' }),
    '서울특별시 강남구 역삼동 736-1',
  );
});

test('도로명 주소는 동을 유지한다', () => {
  assert.equal(
    formatAddress({ region: '서울특별시', city: '강남구', district: '역삼동', street: '테헤란로', streetNumber: '152' }),
    '서울특별시 강남구 역삼동 테헤란로 152',
  );
});

test('값이 없으면 undefined', () => {
  assert.equal(formatAddress(undefined), undefined);
  assert.equal(formatAddress({}), undefined);
});
```

- [ ] **Step 2: 실패 확인** — Run: `yarn test` / Expected: `address.test.ts` 가 모듈 없음으로 FAIL

- [ ] **Step 3: `formatAddress` 구현**

`useCurrentLocation.tsx` 의 `toAddress` 본문을 그대로 옮긴 뒤(`road` 계산, `[region, city, district, road]`,
`Set` 중복 제거), 한 가지를 더한다: 다른 조각에 공백 단위로 포함되는 조각은 버린다.
"포함"은 `` ` ${other} `.includes(` ${part} `) `` 로 판단해 `역삼` 같은 부분 문자열이 `역삼동` 에 걸리지 않게 한다.

- [ ] **Step 4: 통과 확인** — Run: `yarn test` / Expected: 전체 PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/address.ts src/utils/address.test.ts
git commit -m "feat: 주소 조립에서 동 중복 제거"
```

### Task 2: 훅과 홈 화면 연결

**Files:**
- Modify: `src/shared/location/useCurrentLocation.tsx`
- Modify: `src/app/(tabs)/(home)/index.tsx:51,69-73`

**Interfaces:**
- Consumes: `formatAddress` (`@/utils/address`)
- Produces: `useCurrentLocation()` 의 `address: string | null | undefined`

- [ ] **Step 1: 훅 수정**

- `toAddress` 를 지우고 `formatAddress` 를 import 한다.
- `useState<string | null>()` 로 바꾸고 위에 주석: `// undefined: 아직 모름, null: 주소 변환 실패`
- `reverseGeocodeAsync` 의 성공/실패 모두 같은 규칙으로 반영한다:
  `setAddress((prev) => formatAddress(place) ?? prev ?? null)` (catch 에서는 `prev ?? null`).

- [ ] **Step 2: 홈 화면 수정**

```ts
const { address, status } = useCurrentLocation();
// ...
const locationText =
  address ?? t(locationBlocked || address === null ? 'home.locationUnknown' : 'home.locationLoading');
```

- [ ] **Step 3: 검증** — Run: `yarn test && yarn lint && yarn prettier`
  Expected: 테스트 PASS, lint 오류 없음. `npx tsc --noEmit` 도 오류 없음.

- [ ] **Step 4: 시뮬레이터 확인**

위치 카드에 좌표 숫자가 한 번도 보이지 않고 주소가 뜨는지, ko/en 에서 대기 문구가 맞는지 본다.
실패 문구는 시뮬레이터 네트워크를 끊거나 위치를 바다 좌표로 두고 확인한다.

- [ ] **Step 5: Commit**

```bash
git add src/shared/location/useCurrentLocation.tsx "src/app/(tabs)/(home)/index.tsx"
git commit -m "feat: 출퇴근 화면 위치 카드에 좌표 대신 주소만 표시"
```
