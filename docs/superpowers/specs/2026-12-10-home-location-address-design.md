# 출퇴근 화면 위치 카드: 주소만 표시

## 의도

출퇴근(홈) 화면의 위치 카드는 사람이 읽는 주소만 보여준다. GPS 좌표 숫자는
사용자에게 의미가 없고, 주소가 오기 전에 잠깐 보였다 바뀌는 것도 거슬린다.

## 목표

- 주소가 오기 전에는 좌표 대신 "위치를 확인하고 있습니다"(`home.locationLoading`)를 보여준다.
- 주소에 같은 동이 두 번 나오지 않는다.
  `서울특별시 강남구 역삼동 역삼동 736-1` → `서울특별시 강남구 역삼동 736-1`
- 주소를 불러올 수 없으면 "위치를 알 수 없습니다"(`home.locationUnknown`)를 보여준다.

## 하지 않는 것

- 출퇴근 요청에 쓰는 좌표 값, 위치 권한/차단 처리, 출퇴근 버튼 활성 조건은 바꾸지 않는다.
  주소 변환이 실패해도 좌표가 있으면 출퇴근은 그대로 된다.
- 새 번역 키, 레이아웃/색상 변경, 주소 변환 재시도는 없다.

## 접근

- **A. `address` 값으로 구분 (선택)**: `undefined` = 아직 모름, `null` = 변환 실패,
  문자열 = 주소. 상태를 새로 만들지 않아 변경이 가장 작다.
- **B. `addressFailed` 상태 추가**: 더 명시적이지만 상태가 하나 늘고 주소와 같이 관리해야 한다.

훅을 쓰는 곳이 홈 화면 한 곳뿐이라 A 를 골랐다.

## 변경 내용

### `src/shared/location/useCurrentLocation.tsx`

- `address` 타입을 `string | null | undefined` 로 바꾸고 `null` 의 의미를 주석 한 줄로 남긴다.
- `toAddress`: 조각을 이어 붙일 때, 뒤쪽 조각이 이미 포함하고 있는 앞쪽 조각은 버린다
  (`역삼동` 은 `역삼동 736-1` 에 포함되므로 제거). 기존의 완전 일치 중복 제거(`Set`)는 유지한다.
- 주소 변환이 실패하거나 결과가 비면 `address` 를 `null` 로 둔다. 단, 이미 받아 둔 주소가
  있으면 덮어쓰지 않고 유지한다.

### `src/app/(tabs)/(home)/index.tsx`

- `locationText` 에서 좌표 분기를 없앤다.
  - 주소가 있으면 주소
  - `address === null` 이거나 위치가 차단(`denied`/`unavailable`)이면 `home.locationUnknown`
  - 그 외에는 `home.locationLoading`
- 쓰지 않게 되는 `coords` 구조 분해를 정리한다.

## 확인

- `toAddress` 의 중복 제거는 작은 단위 테스트 하나로 고정한다(기존 `src/utils/punch.test.ts` 방식).
  테스트하려면 `toAddress` 를 export 한다.
- `yarn lint`, `yarn prettier`, 시뮬레이터에서 주소 표시와 ko/en 문구 확인.
