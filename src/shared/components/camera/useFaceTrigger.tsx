import { useEffect, useRef } from 'react';

import { FACE_HOLD_MS, MIN_FACE_RATIO } from './constants';
import toUploadJpeg, { CapturedPhoto } from './toUploadJpeg';

const FACE_LOST_MS = 400;

interface FaceTriggerProps {
  active: boolean;
  onFaceVisibleChange?: (visible: boolean) => void;
  onCapture: (photo: CapturedPhoto) => void;
  takePhoto: () => Promise<{ filePath: string }>;
}

/**
 * 감지 결과(가장 큰 얼굴의 폭 비율)를 받아, 얼굴이 FACE_HOLD_MS 동안 유지되면 한 번 촬영한다.
 * active 가 false→true 로 바뀌기 전에는 다시 촬영하지 않는다.
 */
export default function useFaceTrigger({ active, onFaceVisibleChange, onCapture, takePhoto }: FaceTriggerProps) {
  // ref
  const visibleSinceRef = useRef<number | undefined>(undefined);
  const visibleRef = useRef<boolean>(false);
  const capturedRef = useRef<boolean>(false);
  const lostTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mountedRef = useRef<boolean>(true);

  // useEffect
  useEffect(() => {
    capturedRef.current = false;
    visibleSinceRef.current = undefined;

    return () => clearTimeout(lostTimerRef.current);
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
      if (!mountedRef.current) {
        return;
      }

      onCapture(photo);
    } catch (err) {
      console.error(err);
      capturedRef.current = false;
      visibleSinceRef.current = undefined;
    }
  };

  const handleFaceRatio = (ratio: number) => {
    if (!active || capturedRef.current) {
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

    const now = Date.now();
    visibleSinceRef.current ??= now;

    if (now - visibleSinceRef.current >= FACE_HOLD_MS) {
      capturedRef.current = true;
      clearTimeout(lostTimerRef.current);
      handleCapture();
    }
  };

  return { reportFaceRatio: handleFaceRatio };
}
