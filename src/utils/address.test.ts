import assert from 'node:assert/strict';
import test from 'node:test';

import { formatAddress } from './address.ts';

test('지번이 동을 포함하면 동을 한 번만 쓴다', () => {
  assert.equal(
    formatAddress({ region: '서울특별시', city: '서울특별시', district: '역삼동', name: '역삼동 736-1' }),
    '서울특별시 역삼동 736-1',
  );
  assert.equal(
    formatAddress({
      region: '서울특별시',
      city: '강남구',
      district: '역삼동',
      street: '역삼동',
      streetNumber: '736-1',
    }),
    '서울특별시 강남구 역삼동 736-1',
  );
});

test('도로명 주소는 동을 유지한다', () => {
  assert.equal(
    formatAddress({
      region: '서울특별시',
      city: '강남구',
      district: '역삼동',
      street: '테헤란로',
      streetNumber: '152',
    }),
    '서울특별시 강남구 역삼동 테헤란로 152',
  );
});

test('값이 없으면 undefined', () => {
  assert.equal(formatAddress(undefined), undefined);
  assert.equal(formatAddress({}), undefined);
});
