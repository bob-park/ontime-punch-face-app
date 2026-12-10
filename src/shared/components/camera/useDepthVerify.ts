import { RefObject, useCallback, useEffect, useRef, useState } from 'react';

import { CameraDepthFrameOutput, CameraRef, Depth, useDepthOutput } from 'react-native-vision-camera';
import { scheduleOnRN } from 'react-native-worklets';

import { DEPTH, DepthVerdict, depthBoxFromCamera, judgeDepth, measureDepth } from '@/utils/depth';

interface FaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface DepthRequest {
  id: number;
  /** 얼굴 상자 안쪽 꼭짓점의 카메라 좌표(0~1) */
  corners: { x: number; y: number }[];
}

interface PendingVerify {
  id: number;
  resolve: (verdict: DepthVerdict) => void;
  timer: ReturnType<typeof setTimeout>;
}

// 워클릿 런타임에서 __DEV__ 에 기대지 않도록 값으로 캡처한다
const LOG_DEPTH = __DEV__;

/**
 * 화면의 얼굴 상자 안쪽을 다음 깊이 프레임으로 판정한다.
 * 판정할 수 없는 경우(상자·카메라 없음, 시간 초과, 예외, 언마운트)는 모두 'unknown'.
 */
export default function useDepthVerify(cameraRef: RefObject<CameraRef | null>): {
  depthOutput: CameraDepthFrameOutput;
  reportBox: (box: FaceBox | undefined) => void;
  verify: () => Promise<DepthVerdict>;
} {
  // ref
  const boxRef = useRef<FaceBox | undefined>(undefined);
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
  // 같은 요청으로 여러 프레임이 보고되거나 시간 초과 뒤에 도착한 결과는 id 가 달라 버려진다
  const handleVerdict = useCallback((id: number, verdict: DepthVerdict) => {
    const pending = pendingRef.current;

    if (!pending || pending.id !== id) {
      return;
    }

    pendingRef.current = undefined;
    clearTimeout(pending.timer);

    if (mountedRef.current) {
      setRequest(undefined);
    }

    pending.resolve(verdict);
  }, []);

  const reportBox = useCallback((box: FaceBox | undefined) => {
    boxRef.current = box;
  }, []);

  const verify = useCallback((): Promise<DepthVerdict> => {
    const box = boxRef.current;
    const camera = cameraRef.current;

    if (!mountedRef.current || !box || !camera) {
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
      handleVerdict(pendingRef.current.id, 'unknown');
    }

    nextIdRef.current += 1;
    const id = nextIdRef.current;

    return new Promise<DepthVerdict>((resolve) => {
      const timer = setTimeout(() => handleVerdict(id, 'unknown'), DEPTH.VERIFY_TIMEOUT_MS);

      pendingRef.current = { id, resolve, timer };
      setRequest({ id, corners });
    });
  }, [cameraRef, handleVerdict]);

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
            console.log('[depth]', verdict, JSON.stringify(box), JSON.stringify(measureDepth(data, stride, box)));
          }
        }
      } catch (err) {
        console.warn('[depth]', String(err));
        verdict = 'unknown';
      } finally {
        converted?.dispose();
        raw.dispose();
      }

      scheduleOnRN(handleVerdict, request.id, verdict);
    },
    [request, handleVerdict],
  );

  // hooks
  const depthOutput = useDepthOutput({ enableFiltering: false, onDepth: handleDepth });

  return { depthOutput, reportBox, verify };
}
