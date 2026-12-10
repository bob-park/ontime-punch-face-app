export type Challenge = 'left' | 'right' | 'blink' | 'smile';
/** yaw > 0 은 사용자 기준 왼쪽. eyeOpen 은 두 눈 중 작은 값. 값을 못 얻으면 undefined. */
export interface FaceSample {
  yaw: number;
  eyeOpen?: number;
  smile?: number;
}
export type LivenessPhase = 'neutral' | 'action' | 'front' | 'passed' | 'failed';
export interface LivenessState {
  challenges: Challenge[];
  /** 지금 지시의 순번(0부터) */
  index: number;
  phase: LivenessPhase;
  /** 이 phase 에 들어온 시각(ms) */
  phaseSince: number;
  /** 기준 자세가 이어지기 시작한 시각 */
  neutralSince?: number;
  /** blink 지시 중 감은 표본을 봤는지 */
  eyesClosed: boolean;
}

export const LIVENESS = {
  YAW_TURN_DEG: 20,
  YAW_FRONT_DEG: 10,
  EYE_OPEN: 0.7,
  EYE_CLOSED: 0.3,
  SMILE_ON: 0.3,
  SMILE_OFF: 0.1,
  NEUTRAL_HOLD_MS: 300,
  STEP_TIMEOUT_MS: 5000,
};

const CHALLENGES: Challenge[] = ['left', 'right', 'blink', 'smile'];

export function pickChallenges(random: () => number = Math.random): [Challenge, Challenge] {
  const first = CHALLENGES[Math.floor(random() * CHALLENGES.length)];
  const rest = CHALLENGES.filter((c) => c !== first);
  return [first, rest[Math.floor(random() * rest.length)]];
}

export function startLiveness(challenges: Challenge[], now: number): LivenessState {
  return { challenges, index: 0, phase: 'neutral', phaseSince: now, eyesClosed: false };
}

const enter = (state: LivenessState, phase: LivenessPhase, now: number, index = state.index): LivenessState => ({
  ...state,
  index,
  phase,
  phaseSince: now,
  neutralSince: undefined,
  eyesClosed: false,
});

/** 값이 없으면(undefined) 비교가 모두 false 가 되어 기준 자세가 아니다 */
const isNeutral = ({ yaw, eyeOpen, smile }: FaceSample) =>
  Math.abs(yaw) <= LIVENESS.YAW_FRONT_DEG &&
  eyeOpen !== undefined &&
  eyeOpen >= LIVENESS.EYE_OPEN &&
  smile !== undefined &&
  smile <= LIVENESS.SMILE_OFF;

/** sample 이 없으면 시간만 흐른 것으로 본다. 바뀐 것이 없으면 같은 객체를 돌려준다. */
export function stepLiveness(state: LivenessState, sample: FaceSample | undefined, now: number): LivenessState {
  if (state.phase === 'passed' || state.phase === 'failed') return state;
  if (now - state.phaseSince >= LIVENESS.STEP_TIMEOUT_MS) return enter(state, 'failed', now);
  if (!sample) return state;

  if (state.phase === 'neutral') {
    if (!isNeutral(sample)) return state.neutralSince === undefined ? state : { ...state, neutralSince: undefined };
    if (state.neutralSince === undefined) return { ...state, neutralSince: now };
    return now - state.neutralSince >= LIVENESS.NEUTRAL_HOLD_MS ? enter(state, 'action', now) : state;
  }

  if (state.phase === 'front') {
    return Math.abs(sample.yaw) <= LIVENESS.YAW_FRONT_DEG ? enter(state, 'passed', now) : state;
  }

  const { yaw, eyeOpen, smile } = sample;
  let done = false;
  switch (state.challenges[state.index]) {
    case 'left':
      if (yaw <= -LIVENESS.YAW_TURN_DEG) return enter(state, 'failed', now);
      done = yaw >= LIVENESS.YAW_TURN_DEG;
      break;
    case 'right':
      if (yaw >= LIVENESS.YAW_TURN_DEG) return enter(state, 'failed', now);
      done = yaw <= -LIVENESS.YAW_TURN_DEG;
      break;
    case 'smile':
      done = smile !== undefined && smile >= LIVENESS.SMILE_ON;
      break;
    case 'blink':
      if (eyeOpen === undefined) break;
      if (eyeOpen <= LIVENESS.EYE_CLOSED) return state.eyesClosed ? state : { ...state, eyesClosed: true };
      done = state.eyesClosed && eyeOpen >= LIVENESS.EYE_OPEN;
      break;
  }
  if (!done) return state;
  const next = state.index + 1;
  return next < state.challenges.length ? enter(state, 'neutral', now, next) : enter(state, 'front', now);
}

const probability = (p?: number) => (p !== undefined && p >= 0 && p <= 1 ? p : undefined);

export function toFaceSample(
  face: {
    yawAngle: number;
    leftEyeOpenProbability?: number;
    rightEyeOpenProbability?: number;
    smilingProbability?: number;
  },
  yawLeftSign: 1 | -1,
): FaceSample {
  const left = probability(face.leftEyeOpenProbability);
  const right = probability(face.rightEyeOpenProbability);
  return {
    yaw: face.yawAngle * yawLeftSign,
    eyeOpen: left === undefined || right === undefined ? undefined : Math.min(left, right),
    smile: probability(face.smilingProbability),
  };
}
