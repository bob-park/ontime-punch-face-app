import assert from 'node:assert/strict';
import test from 'node:test';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createStore } from 'zustand/vanilla';

import { migrateLivenessMode, resolveLivenessMode } from './livenessMode.ts';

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

test('zustand persist: 버전 없이 저장된 depthCheck 가 version 1 스토어에서 옮겨진다', () => {
  const items = new Map<string, string>();
  const storage = createJSONStorage(() => ({
    getItem: (name: string) => items.get(name) ?? null,
    setItem: (name: string, value: string) => {
      items.set(name, value);
    },
    removeItem: (name: string) => {
      items.delete(name);
    },
  }));

  // 업데이트 전 스토어: version 옵션이 없었다
  const before = createStore(persist(() => ({ depthCheck: false, pinFailures: 0 }), { name: 'app', storage }));
  before.setState({ depthCheck: true, pinFailures: 2 });

  assert.equal(JSON.parse(items.get('app') ?? '').version, 0);

  const after = createStore(
    persist(() => ({ livenessMode: 'challenge', pinFailures: 0 }), {
      name: 'app',
      storage,
      version: 1,
      migrate: migrateLivenessMode,
    }),
  );

  assert.equal(after.getState().livenessMode, 'depth');
  assert.equal(after.getState().pinFailures, 2);
  assert.deepEqual(JSON.parse(items.get('app') ?? ''), {
    state: { livenessMode: 'depth', pinFailures: 2 },
    version: 1,
  });
});
