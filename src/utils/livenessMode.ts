/** 출퇴근 촬영 때의 본인 확인 방식. depth = 전면 깊이 카메라, challenge = 고개·눈·미소 지시, off = 확인 없음 */
export type LivenessMode = 'depth' | 'challenge' | 'off';

const MODES: readonly unknown[] = ['depth', 'challenge', 'off'];

/** zustand persist 의 migrate. 버전 0 은 depthCheck(켜짐/꺼짐)만 있었다. */
export function migrateLivenessMode(persisted: unknown, version: number): unknown {
  if (version !== 0 || typeof persisted !== 'object' || persisted === null) {
    return persisted;
  }

  const { depthCheck, ...rest } = persisted as Record<string, unknown>;

  return { ...rest, livenessMode: depthCheck === true ? 'depth' : 'challenge' };
}

/** 실제로 쓸 방식. 저장 값이 깨졌거나, depth 인데 전면 깊이 카메라가 없으면 지시로 돌아간다(검사 없이 찍는 것은 off 뿐이다). */
export function resolveLivenessMode(mode: unknown, hasDepthDevice: boolean): LivenessMode {
  if (!MODES.includes(mode) || (mode === 'depth' && !hasDepthDevice)) {
    return 'challenge';
  }

  return mode as LivenessMode;
}
