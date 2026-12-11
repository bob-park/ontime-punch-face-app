import { RefObject, useCallback, useEffect, useRef, useState } from 'react';

import { CameraDepthFrameOutput, CameraRef, Depth, useDepthOutput } from 'react-native-vision-camera';
import { scheduleOnRN } from 'react-native-worklets';

import { DEPTH, DepthVerdict, ScreenBox, depthBoxFromCamera, isSameBox, judgeDepth, measureDepth } from '@/utils/depth';

interface DepthRequest {
  id: number;
  /** 요청한 시각(Date.now()). 로그에 걸린 시간을 남긴다 */
  startedAt: number;
  /** 요청할 때 얼굴 폭 / 프리뷰 폭. 로그에 남긴다 */
  faceRatio: number;
  /** 얼굴 상자 안쪽 꼭짓점의 카메라 좌표(0~1) */
  corners: { x: number; y: number }[];
}

interface PendingVerify {
  id: number;
  /** 판정을 요청할 때의 얼굴 상자 */
  box: ScreenBox;
  /** 연달아 'live' 로 판정된 프레임 수 */
  lives: number;
  /** 마지막으로 판정된 프레임. 시간 초과 때 'far' 였으면 'far' 로 끝낸다 */
  last?: DepthVerdict;
  resolve: (verdict: DepthVerdict) => void;
  timer: ReturnType<typeof setTimeout>;
}

/** 화면 좌표 얼굴 상자와 그 폭 / 프리뷰 폭(트리거가 MIN_FACE_RATIO 와 비교하는 값) */
export type ReportedBox = ScreenBox & { ratio: number };

// 워클릿 런타임에서 __DEV__ 에 기대지 않도록 값으로 캡처한다
const LOG_DEPTH = __DEV__;
const LIVE_FRAMES = 2;

// 지정하지 않으면 라이브러리가 버려진 프레임마다 JS 로 넘어와 console.warn 한다(릴리스에서도)
const ignoreDroppedFrame = () => {};

/**
 * 화면의 얼굴 상자 안쪽을 이어지는 깊이 프레임으로 판정한다.
 * 'flat' 프레임이 하나라도 나오면 'flat', 'live' 가 두 프레임 연달아 나오면 'live'.
 * 판정할 수 없는 경우(상자·카메라 없음, 다른 얼굴이 큼, 시간 초과, 예외, 언마운트)는 모두 'unknown'.
 * confirm 은 'live' 뒤 촬영 직전에 같은 얼굴이 그대로 있는지 다시 본다.
 */
export default function useDepthVerify(cameraRef: RefObject<CameraRef | null>): {
  depthOutput: CameraDepthFrameOutput;
  reportBox: (box: ReportedBox | undefined, crowded: boolean) => void;
  verify: () => Promise<DepthVerdict>;
  confirm: () => boolean;
} {
  // ref
  const boxRef = useRef<ReportedBox | undefined>(undefined);
  // 가장 큰 얼굴 넓이의 SECOND_FACE_RATIO 를 넘는 다른 얼굴이 있다
  const crowdedRef = useRef<boolean>(false);
  const verifiedBoxRef = useRef<ScreenBox | undefined>(undefined);
  const pendingRef = useRef<PendingVerify | undefined>(undefined);
  const nextIdRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);

  // state
  const [request, setRequest] = useState<DepthRequest | undefined>(undefined);

  // useEffect
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      const pending = pendingRef.current;

      if (pending) {
        pendingRef.current = undefined;
        clearTimeout(pending.timer);
        pending.resolve('unknown');
      }
    };
  }, []);

  // callback
  // 시간 초과 뒤에 도착한 결과나 지난 요청의 결과는 id 가 달라 버려진다
  const handleFinish = useCallback((id: number, verdict: DepthVerdict) => {
    const pending = pendingRef.current;

    if (!pending || pending.id !== id) {
      return;
    }

    pendingRef.current = undefined;
    clearTimeout(pending.timer);
    verifiedBoxRef.current = verdict === 'live' ? pending.box : undefined;

    if (mountedRef.current) {
      setRequest(undefined);
    }

    pending.resolve(verdict);
  }, []);

  // 워클릿이 다시 등록돼도 셈이 흐트러지지 않게 프레임 수는 JS 쪽에서 요청별로 센다
  const handleFrameVerdict = useCallback(
    (id: number, verdict: DepthVerdict) => {
      const pending = pendingRef.current;

      if (!pending || pending.id !== id) {
        return;
      }

      if (verdict === 'flat') {
        handleFinish(id, 'flat');
        return;
      }

      // 'unknown'·'far' 프레임은 요청을 끝내지 않고(시간 초과까지 기다린다) 연속 'live' 만 끊는다
      pending.last = verdict;
      pending.lives = verdict === 'live' ? pending.lives + 1 : 0;

      if (pending.lives >= LIVE_FRAMES) {
        handleFinish(id, 'live');
      }
    },
    [handleFinish],
  );

  const reportBox = useCallback((box: ReportedBox | undefined, crowded: boolean) => {
    boxRef.current = box;
    crowdedRef.current = crowded;
  }, []);

  const verify = useCallback((): Promise<DepthVerdict> => {
    const box = boxRef.current;
    const camera = cameraRef.current;

    verifiedBoxRef.current = undefined;

    if (!mountedRef.current || !box || !camera || crowdedRef.current) {
      return Promise.resolve('unknown');
    }

    const margin = (1 - DEPTH.FACE_INNER) / 2;
    const left = box.x + box.width * margin;
    const right = box.x + box.width * (1 - margin);
    const top = box.y + box.height * margin;
    const bottom = box.y + box.height * (1 - margin);
    let corners: DepthRequest['corners'];

    try {
      // 프리뷰가 아직 준비되지 않았으면 던진다
      corners = [
        { x: left, y: top },
        { x: right, y: top },
        { x: left, y: bottom },
        { x: right, y: bottom },
      ].map((point) => {
        const { x, y } = camera.convertViewPointToCameraPoint(point);
        return { x, y };
      });
    } catch (err) {
      console.warn(err);
      return Promise.resolve('unknown');
    }

    // 앞선 요청이 남아 있으면 'unknown' 으로 끝낸다
    if (pendingRef.current) {
      handleFinish(pendingRef.current.id, 'unknown');
    }

    nextIdRef.current += 1;
    const id = nextIdRef.current;

    return new Promise<DepthVerdict>((resolve) => {
      const timer = setTimeout(
        () => handleFinish(id, pendingRef.current?.last === 'far' ? 'far' : 'unknown'),
        DEPTH.VERIFY_TIMEOUT_MS,
      );

      pendingRef.current = { id, box, lives: 0, resolve, timer };
      setRequest({ id, startedAt: Date.now(), faceRatio: box.ratio, corners });
    });
  }, [cameraRef, handleFinish]);

  // 'live' 로 판정한 얼굴이 지금도 하나뿐이고 크게 움직이지 않았을 때만 true
  const confirm = useCallback((): boolean => {
    const verified = verifiedBoxRef.current;
    const current = boxRef.current;

    return !!verified && !!current && !crowdedRef.current && isSameBox(verified, current);
  }, []);

  // 프레임은 어느 경로로 끝나든 여기서 dispose 한다(남기면 카메라가 멈춘다)
  const handleDepth = useCallback(
    (raw: Depth) => {
      'worklet';
      if (!request) {
        raw.dispose();
        return;
      }

      let converted: Depth | undefined;
      let verdict: DepthVerdict = 'unknown';

      try {
        if (raw.pixelFormat !== 'depth-32-bit' && raw.availableDepthPixelFormats.includes('depth-32-bit')) {
          converted = raw.convert('depth-32-bit');
        }

        const depth = raw.pixelFormat === 'depth-32-bit' ? raw : converted;

        if (depth) {
          const data = new Float32Array(depth.getDepthData());
          const stride = depth.bytesPerRow / 4 || depth.width;
          const box = depthBoxFromCamera(request.corners, depth.width, depth.height);

          verdict = judgeDepth(data, stride, box);

          if (LOG_DEPTH) {
            console.log(
              `[depth] ${verdict} ${Date.now() - request.startedAt}ms faceRatio=${request.faceRatio.toFixed(2)}`,
              JSON.stringify(box),
              JSON.stringify(measureDepth(data, stride, box)),
            );
          }
        }
      } catch (err) {
        console.warn('[depth]', String(err));
        verdict = 'unknown';
      } finally {
        try {
          converted?.dispose();
        } finally {
          raw.dispose();
        }
      }

      scheduleOnRN(handleFrameVerdict, request.id, verdict);
    },
    [request, handleFrameVerdict],
  );

  // hooks
  const depthOutput = useDepthOutput({
    enableFiltering: false,
    onDepth: handleDepth,
    onDepthFrameDropped: ignoreDroppedFrame,
  });

  return { depthOutput, reportBox, verify, confirm };
}
