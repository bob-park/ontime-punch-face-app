import { RefObject, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Platform, Text, View } from 'react-native';
import { CameraDevice, CameraOutput, CameraRef, usePhotoOutput } from 'react-native-vision-camera';
import type { Camera as DetectorCamera, Face } from 'react-native-vision-camera-face-detector';

import { DEPTH } from '@/utils/depth';
import { toFaceSample } from '@/utils/liveness';

import { useTranslation } from 'react-i18next';

import CameraGate from './CameraGate';
import { CapturedPhoto, FaceCameraProps } from './FaceCamera.types';
import { YAW_LEFT_SIGN } from './constants';
import useDepthVerify from './useDepthVerify';
import useFaceTrigger from './useFaceTrigger';

export type { CapturedPhoto };

type ReportFace = ReturnType<typeof useFaceTrigger>['reportFace'];
type ReportBox = ReturnType<typeof useDepthVerify>['reportBox'];

const yawLeftSign = Platform.OS === 'ios' ? YAW_LEFT_SIGN.ios : YAW_LEFT_SIGN.android;

// 감지기 JS 모듈은 불러오는 순간 네이티브 모듈을 찾는다. 네이티브 모듈이 빠진 빌드(iOS 시뮬레이터)에서
// 앱 시작이 깨지지 않도록 카메라를 그릴 때 불러오고, 실패하면 안내만 보여 준다(검사 없이 찍지 않는다).
const loadDetectorCamera = (): typeof DetectorCamera | undefined => {
  try {
    return require('react-native-vision-camera-face-detector').Camera;
  } catch (err) {
    console.warn(err);
    return undefined;
  }
};

// 감지기의 useFaceDetectorOutput 은 렌더마다 출력을 새로 만들어 카메라를 재설정한다.
// 그래서 <Camera> 를 그리는 컴포넌트는 memo 로 감싸고 props 를 모두 참조가 바뀌지 않는 값으로만 받는다
// (device 는 훅이 memo 하고, outputs 는 부르는 쪽의 useMemo, cameraRef 는 ref 객체, onFacesDetected 는 ref 를 거치는 useCallback).
// 부모 화면이 얼굴 표시·지시 갱신·깊이 요청으로 다시 그려져도 active·liveness 가 바뀌지 않는 한 여기는 다시 그려지지 않는다.
const DetectorCameraView = memo(function DetectorCameraView({
  Camera,
  device,
  active,
  runClassifications,
  trackingEnabled,
  outputs,
  cameraRef,
  onFacesDetected,
}: Readonly<{
  Camera: typeof DetectorCamera;
  device: CameraDevice;
  active: boolean;
  runClassifications?: boolean;
  trackingEnabled?: boolean;
  outputs: CameraOutput[];
  cameraRef?: RefObject<CameraRef | null>;
  onFacesDetected: (faces: Face[]) => void;
}>) {
  return (
    <Camera
      ref={cameraRef}
      style={{ flex: 1 }}
      device={device}
      isActive={active}
      autoMode
      cameraFacing="front"
      performanceMode="fast"
      runClassifications={runClassifications}
      trackingEnabled={trackingEnabled}
      outputs={outputs}
      onFacesDetected={onFacesDetected}
      onError={(error) => console.error(error)}
    />
  );
});

// 감지 결과를 트리거로 넘기고 레이아웃·"카메라 없음" 표시를 맡는다. 일반·깊이 모드가 함께 쓴다
function FaceDetectorView({
  device,
  active,
  liveness,
  outputs,
  cameraRef,
  reportFace,
  reportBox,
  onReady,
}: Readonly<{
  device: CameraDevice;
  active: boolean;
  liveness?: boolean;
  onReady?: () => void;
  outputs: CameraOutput[];
  cameraRef?: RefObject<CameraRef | null>;
  reportFace: ReportFace;
  /** 깊이 모드에서만. 매 감지마다 가장 큰 얼굴의 화면 좌표 상자(없으면 undefined)와 그만큼 큰 다른 얼굴이 있는지 */
  reportBox?: ReportBox;
}>) {
  // ref
  const viewWidthRef = useRef<number>(0);
  const reportRef = useRef<{ reportFace?: ReportFace; reportBox?: ReportBox }>({});

  // state
  const [Camera] = useState(loadDetectorCamera);

  // hooks
  const { t } = useTranslation();

  // useEffect
  useEffect(() => {
    reportRef.current = { reportFace, reportBox };
  });

  // Camera 는 처음 그릴 때 정해지고 바뀌지 않으므로 카메라 화면이 그려질 때 한 번만 불린다
  useEffect(() => {
    if (Camera) {
      onReady?.();
    }
  }, [Camera]);

  // callback
  // Face 는 네이티브 객체라 필요한 값만 여기서 바로 읽고 들고 있지 않는다.
  // liveness·깊이 모드가 바뀔 때만 새로 만들어지므로 DetectorCameraView 는 지금처럼 active·liveness 가 바뀔 때만 다시 그려진다
  const depth = !!reportBox;
  const handleFacesDetected = useCallback(
    (faces: Face[]) => {
      const width = viewWidthRef.current;
      // 지시·깊이 판정은 서버(src/utils/punch.ts)와 같이 넓이로 가장 큰 얼굴을 고른다. 얼굴 등록은 지금처럼 폭으로 고른다
      const byArea = liveness || depth;
      const size = (f: Face) => (byArea ? f.bounds.width * f.bounds.height : f.bounds.width);
      const face = faces.reduce<Face | undefined>(
        (largest, f) => (!largest || size(f) > size(largest) ? f : largest),
        undefined,
      );

      if (!face || width <= 0) {
        reportRef.current.reportBox?.(undefined, false);
        reportRef.current.reportFace?.(0);
        return;
      }

      if (!liveness) {
        if (depth) {
          const { x, y, width: w, height: h } = face.bounds;
          const crowded = faces.some((f) => f !== face && size(f) > size(face) * DEPTH.SECOND_FACE_RATIO);
          reportRef.current.reportBox?.({ x, y, width: w, height: h, ratio: face.bounds.width / width }, crowded);
        }

        reportRef.current.reportFace?.(face.bounds.width / width, toFaceSample(face, yawLeftSign));
        return;
      }

      const { x, y, width: w, height: h } = face.bounds;
      reportRef.current.reportFace?.(face.bounds.width / width, toFaceSample(face, yawLeftSign), {
        trackingId: face.trackingId,
        x,
        y,
        width: w,
        height: h,
      });
    },
    [liveness, depth],
  );

  if (!Camera) {
    return (
      <View className="bg-body dark:bg-body-dark flex size-full items-center justify-center gap-4 p-8">
        <Text className="text-content dark:text-content-dark text-center text-lg">{t('camera.unavailable')}</Text>
      </View>
    );
  }

  return (
    <View
      className="size-full"
      onLayout={(e) => {
        viewWidthRef.current = e.nativeEvent.layout.width;
      }}
    >
      <DetectorCameraView
        Camera={Camera}
        device={device}
        active={active}
        runClassifications={liveness}
        trackingEnabled={liveness}
        outputs={outputs}
        cameraRef={cameraRef}
        onFacesDetected={handleFacesDetected}
      />
    </View>
  );
}

// MLKit 얼굴 감지(iOS, Android 공통)
function DetectorFaceCamera({
  device,
  active,
  liveness,
  onFaceVisibleChange,
  onCapture,
  onLivenessChange,
  onLivenessFail,
  onReady,
  shutterRef,
  onCaptureFail,
}: Readonly<FaceCameraProps & { device: CameraDevice }>) {
  // hooks
  const photoOutput = usePhotoOutput({ containerFormat: 'jpeg' });
  const { reportFace } = useFaceTrigger({
    active,
    liveness,
    onFaceVisibleChange,
    onCapture,
    onLivenessChange,
    onLivenessFail,
    takePhoto: () => photoOutput.capturePhotoToFile({}, {}),
    shutterRef,
    onCaptureFail,
  });

  // memorize
  const outputs = useMemo(() => [photoOutput], [photoOutput]);

  return (
    <FaceDetectorView
      device={device}
      active={active}
      liveness={liveness}
      outputs={outputs}
      reportFace={reportFace}
      onReady={onReady}
    />
  );
}

// 전면 TrueDepth 카메라. 얼굴 유지로 촬영이 결정되면 깊이 판정이 'live' 일 때만 찍는다(지시는 하지 않는다)
function DepthFaceCamera({
  device,
  active,
  onFaceVisibleChange,
  onCapture,
  onDepthReject,
  onReady,
}: Readonly<FaceCameraProps & { device: CameraDevice }>) {
  // ref
  const cameraRef = useRef<CameraRef | null>(null);

  // hooks
  const photoOutput = usePhotoOutput({ containerFormat: 'jpeg' });
  const { depthOutput, reportBox, verify, confirm } = useDepthVerify(cameraRef);
  const { reportFace } = useFaceTrigger({
    active,
    onFaceVisibleChange,
    onCapture,
    depth: { verify, confirm },
    onDepthReject,
    takePhoto: () => photoOutput.capturePhotoToFile({}, {}),
  });

  // memorize
  const outputs = useMemo(() => [photoOutput, depthOutput], [photoOutput, depthOutput]);

  return (
    <FaceDetectorView
      device={device}
      active={active}
      outputs={outputs}
      cameraRef={cameraRef}
      reportFace={reportFace}
      reportBox={reportBox}
      onReady={onReady}
    />
  );
}

export default function FaceCamera(props: Readonly<FaceCameraProps>) {
  if (props.depth) {
    return <CameraGate depth>{(device) => <DepthFaceCamera device={device} {...props} />}</CameraGate>;
  }

  return <CameraGate>{(device) => <DetectorFaceCamera device={device} {...props} />}</CameraGate>;
}
