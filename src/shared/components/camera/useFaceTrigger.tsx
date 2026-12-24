import { type Ref, useEffect, useImperativeHandle, useRef } from 'react';

import type { DepthVerdict } from '@/utils/depth';
import {
  FaceIdentity,
  FaceSample,
  LivenessState,
  isSameFace,
  pickChallenges,
  startLiveness,
  stepLiveness,
} from '@/utils/liveness';

import { LivenessView } from './FaceCamera.types';
import { FACE_HOLD_MS, LIVENESS_TICK_MS, MIN_FACE_RATIO } from './constants';
import toUploadJpeg, { CapturedPhoto } from './toUploadJpeg';

const FACE_LOST_MS = 400;

interface DepthCheck {
  verify: () => Promise<DepthVerdict>;
  confirm: () => boolean;
}

interface FaceTriggerProps {
  active: boolean;
  liveness?: boolean;
  onFaceVisibleChange?: (visible: boolean) => void;
  onCapture: (photo: CapturedPhoto) => void;
  onLivenessChange?: (view: LivenessView | undefined) => void;
  onLivenessFail?: () => void;
  /**
   * 있으면 얼굴 유지로 촬영이 결정됐을 때 verify 가 'live' 이고 촬영 직전 confirm 이 true 인 경우에만 찍는다.
   * 둘을 한 객체로 받아 재확인을 빠뜨릴 수 없게 한다
   */
  depth?: DepthCheck;
  onDepthReject?: (verdict: Exclude<DepthVerdict, 'live'>) => void;
  takePhoto: () => Promise<{ filePath: string }>;
  /** 있으면 얼굴이 유지돼도 찍지 않고, 담긴 함수를 부를 때 찍는다 */
  shutterRef?: Ref<() => boolean>;
  onCaptureFail?: () => void;
}

const toLivenessView = (state: LivenessState, phase: LivenessView['phase']): LivenessView => ({
  phase,
  challenge: phase === 'action' ? state.challenges[state.index] : undefined,
  index: state.index,
  total: state.challenges.length,
  startedAt: state.phaseSince,
});

/**
 * 감지 결과(가장 큰 얼굴의 폭 비율)를 받아, 얼굴이 FACE_HOLD_MS 동안 유지되면 한 번 촬영한다.
 * liveness 가 켜져 있으면 얼굴 유지 대신 지시를 통과해야 촬영한다.
 * shutterRef 가 있으면 얼굴 유지로는 찍지 않고 버튼(담긴 함수)으로만 찍는다.
 * active 가 false→true 로 바뀌기 전에는 다시 촬영하지 않는다.
 */
export default function useFaceTrigger({
  active,
  liveness,
  onFaceVisibleChange,
  onCapture,
  onLivenessChange,
  onLivenessFail,
  depth,
  onDepthReject,
  takePhoto,
  shutterRef,
  onCaptureFail,
}: FaceTriggerProps) {
  // ref
  const visibleSinceRef = useRef<number | undefined>(undefined);
  const visibleRef = useRef<boolean>(false);
  const capturedRef = useRef<boolean>(false);
  const lostTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mountedRef = useRef<boolean>(true);
  // 지시 흐름은 상태를 ref 로만 들고, 타이머는 만든 렌더가 아니라 마지막 렌더의 콜백을 부른다
  const activeRef = useRef<boolean>(false);
  const livenessRef = useRef<LivenessState | undefined>(undefined);
  // 지시를 하고 있는 얼굴(직전 프레임의 가장 큰 얼굴). livenessRef 와 함께 지운다
  const identityRef = useRef<FaceIdentity | undefined>(undefined);
  const livenessFailedRef = useRef<boolean>(false);
  const tickRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const latestRef = useRef({ onLivenessChange, onLivenessFail, onDepthReject });
  // active 가 바뀔 때마다 늘린다. 깊이 판정을 기다리는 사이 active 가 false→true 로 돌아와도 지난 판정이 촬영하지 않게 한다
  const activeSessionRef = useRef<number>(0);

  // useEffect
  useEffect(() => {
    latestRef.current = { onLivenessChange, onLivenessFail, onDepthReject };
  }, [onLivenessChange, onLivenessFail, onDepthReject]);

  useEffect(() => {
    activeSessionRef.current += 1;
    capturedRef.current = false;
    visibleSinceRef.current = undefined;
    livenessFailedRef.current = false;
    activeRef.current = active;

    return () => {
      // 이 뒤로 남은 타이머나 감지 콜백이 지시 콜백·촬영을 부르지 않게 한다
      activeRef.current = false;
      clearTimeout(lostTimerRef.current);
      clearInterval(tickRef.current);
      livenessRef.current = undefined;
      identityRef.current = undefined;
    };
  }, [active]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // handle
  const handleVisible = (visible: boolean) => {
    if (visibleRef.current === visible) {
      return;
    }

    visibleRef.current = visible;
    onFaceVisibleChange?.(visible);
  };

  const handleCapture = async () => {
    try {
      const { filePath } = await takePhoto();
      // 센서 방향 그대로의 크기라 회전 전후가 다를 수 있어 크기는 넘기지 않는다
      const photo = await toUploadJpeg(filePath.startsWith('file://') ? filePath : `file://${filePath}`);

      // 사진을 찍고 줄이는 사이에 화면을 나갔으면(취소, 시간 초과) 기록을 시작하지 않는다
      if (!mountedRef.current || ((liveness || depth) && !activeRef.current)) {
        return;
      }

      onCapture(photo);
    } catch (err) {
      console.error(err);
      capturedRef.current = false;
      visibleSinceRef.current = undefined;

      if (mountedRef.current) {
        onCaptureFail?.();
      }
    }
  };

  // 판정이 'live' 가 아니면(던져도) 찍지 않고 capturedRef 를 그대로 두어 active 가 다시 켜지기 전까지 멈춘다
  const handleVerifiedCapture = async (check: DepthCheck) => {
    const session = activeSessionRef.current;
    let verdict: DepthVerdict;

    try {
      verdict = await check.verify();
    } catch (err) {
      console.warn(err);
      verdict = 'unknown';
    }

    if (!mountedRef.current || !activeRef.current || activeSessionRef.current !== session) {
      return;
    }

    // 판정한 얼굴이 그 사이 바뀌었거나 다른 얼굴이 커졌으면 찍지 않는다
    if (verdict === 'live' && !check.confirm()) {
      verdict = 'unknown';
    }

    if (verdict !== 'live') {
      latestRef.current.onDepthReject?.(verdict);
      return;
    }

    handleCapture();
  };

  const handleFaceRatio = (ratio: number) => {
    if (!active || capturedRef.current) {
      return;
    }

    // 버튼을 누르려고 뻗은 팔이 얼굴을 잠깐 가려도 버튼이 바로 꺼지지 않게, 걸어 둔 lost 타이머에 맡긴다
    if (shutterRef && ratio < MIN_FACE_RATIO) {
      return;
    }

    clearTimeout(lostTimerRef.current);

    if (ratio < MIN_FACE_RATIO) {
      visibleSinceRef.current = undefined;
      handleVisible(false);
      return;
    }

    handleVisible(true);

    // 감지 콜백이 끊기면(얼굴이 사라져도 빈 결과를 주지 않는 기기) 사라진 것으로 본다
    lostTimerRef.current = setTimeout(() => {
      visibleSinceRef.current = undefined;
      handleVisible(false);
    }, FACE_LOST_MS);

    // 버튼으로 찍는 화면은 얼굴이 보이는지만 알린다
    if (shutterRef) {
      return;
    }

    const now = Date.now();
    visibleSinceRef.current ??= now;

    if (now - visibleSinceRef.current >= FACE_HOLD_MS) {
      capturedRef.current = true;
      clearTimeout(lostTimerRef.current);

      if (depth) {
        handleVerifiedCapture(depth);
      } else {
        handleCapture();
      }
    }
  };

  const handleShutter = () => {
    if (!active || capturedRef.current || !visibleRef.current) {
      return false;
    }

    capturedRef.current = true;
    clearTimeout(lostTimerRef.current);
    handleCapture();

    return true;
  };

  useImperativeHandle(shutterRef, () => handleShutter);

  const handleLivenessReset = () => {
    clearInterval(tickRef.current);
    identityRef.current = undefined;

    if (!livenessRef.current) {
      return;
    }

    livenessRef.current = undefined;
    latestRef.current.onLivenessChange?.(undefined);
  };

  // 표본 없이(tick) 부르면 stepLiveness 는 제한 시간 실패만 낼 수 있어 tick 에서 촬영으로 가는 경로는 없다
  const handleLivenessStep = (sample: FaceSample | undefined) => {
    const prev = livenessRef.current;

    if (!prev || !activeRef.current) {
      return;
    }

    const next = stepLiveness(prev, sample, Date.now());

    if (next === prev) {
      return;
    }

    if (next.phase === 'passed' || next.phase === 'failed') {
      clearTimeout(lostTimerRef.current);
      handleLivenessReset();

      if (next.phase === 'passed') {
        capturedRef.current = true;
        handleCapture();
      } else {
        livenessFailedRef.current = true;
        latestRef.current.onLivenessFail?.();
      }
      return;
    }

    livenessRef.current = next;

    if (next.phase !== prev.phase || next.index !== prev.index) {
      latestRef.current.onLivenessChange?.(toLivenessView(next, next.phase));
    }
  };

  const handleLivenessFace = (ratio: number, sample?: FaceSample, identity?: FaceIdentity) => {
    if (!activeRef.current || capturedRef.current || livenessFailedRef.current) {
      return;
    }

    if (ratio < MIN_FACE_RATIO) {
      // 지시 중에는 한 프레임 비었다고 다시 시작하지 않는다. 걸어 둔 lost 타이머가 FACE_LOST_MS 뒤에 정리한다.
      // 표본도 넣지 않는다(제한 시간은 tick 이 계속 센다)
      if (livenessRef.current) {
        return;
      }

      clearTimeout(lostTimerRef.current);
      handleVisible(false);
      return;
    }

    clearTimeout(lostTimerRef.current);
    handleVisible(true);

    // 지시 중에 가장 큰 얼굴이 다른 얼굴로 바뀌면(사진을 들이미는 등) 얼굴이 사라진 것과 같이 새로 뽑아 다시 시작한다.
    // 얼굴 정보가 없으면 같은 얼굴로 치지 않는다
    if (livenessRef.current && (!identity || !identityRef.current || !isSameFace(identityRef.current, identity))) {
      handleLivenessReset();
    }

    identityRef.current = identity;

    lostTimerRef.current = setTimeout(() => {
      handleLivenessReset();
      handleVisible(false);
    }, FACE_LOST_MS);

    if (!livenessRef.current) {
      const state = startLiveness(pickChallenges(), Date.now());

      livenessRef.current = state;
      latestRef.current.onLivenessChange?.(toLivenessView(state, 'neutral'));
      tickRef.current = setInterval(() => handleLivenessStep(undefined), LIVENESS_TICK_MS);
    }

    handleLivenessStep(sample);
  };

  const handleReportFace = (ratio: number, sample?: FaceSample, identity?: FaceIdentity) =>
    liveness ? handleLivenessFace(ratio, sample, identity) : handleFaceRatio(ratio);

  return { reportFace: handleReportFace };
}
