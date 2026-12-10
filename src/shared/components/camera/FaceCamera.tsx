import { memo, useCallback, useEffect, useRef, useState } from 'react';

import { Platform, Text, View } from 'react-native';
import { CameraDevice, CameraPhotoOutput, usePhotoOutput } from 'react-native-vision-camera';
import type { Camera as DetectorCamera, Face } from 'react-native-vision-camera-face-detector';

import { toFaceSample } from '@/utils/liveness';

import { useTranslation } from 'react-i18next';

import CameraGate from './CameraGate';
import { CapturedPhoto, FaceCameraProps } from './FaceCamera.types';
import { YAW_LEFT_SIGN } from './constants';
import useFaceTrigger from './useFaceTrigger';

export type { CapturedPhoto };

type ReportFace = ReturnType<typeof useFaceTrigger>['reportFace'];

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
// (device·photoOutput 은 훅이 memo 하고, onFacesDetected 는 ref 를 거치는 useCallback([liveness])).
// 부모 화면이 얼굴 표시·지시 갱신으로 다시 그려져도 active·liveness 가 바뀌지 않는 한 여기는 다시 그려지지 않는다.
const DetectorCameraView = memo(function DetectorCameraView({
  Camera,
  device,
  active,
  runClassifications,
  trackingEnabled,
  photoOutput,
  onFacesDetected,
}: Readonly<{
  Camera: typeof DetectorCamera;
  device: CameraDevice;
  active: boolean;
  runClassifications?: boolean;
  trackingEnabled?: boolean;
  photoOutput: CameraPhotoOutput;
  onFacesDetected: (faces: Face[]) => void;
}>) {
  return (
    <Camera
      style={{ flex: 1 }}
      device={device}
      isActive={active}
      autoMode
      cameraFacing="front"
      performanceMode="fast"
      runClassifications={runClassifications}
      trackingEnabled={trackingEnabled}
      outputs={[photoOutput]}
      onFacesDetected={onFacesDetected}
      onError={(error) => console.error(error)}
    />
  );
});

// MLKit 얼굴 감지(iOS, Android 공통)
function DetectorFaceCamera({
  device,
  active,
  liveness,
  onFaceVisibleChange,
  onCapture,
  onLivenessChange,
  onLivenessFail,
}: Readonly<FaceCameraProps & { device: CameraDevice }>) {
  // ref
  const viewWidthRef = useRef<number>(0);
  const reportFaceRef = useRef<ReportFace>(undefined);

  // state
  const [Camera] = useState(loadDetectorCamera);

  // hooks
  const { t } = useTranslation();
  const photoOutput = usePhotoOutput({ containerFormat: 'jpeg' });
  const { reportFace } = useFaceTrigger({
    active,
    liveness,
    onFaceVisibleChange,
    onCapture,
    onLivenessChange,
    onLivenessFail,
    takePhoto: () => photoOutput.capturePhotoToFile({}, {}),
  });

  // useEffect
  useEffect(() => {
    reportFaceRef.current = reportFace;
  });

  // callback
  // Face 는 네이티브 객체라 필요한 값만 여기서 바로 읽고 들고 있지 않는다.
  // liveness 가 바뀔 때만 새로 만들어지므로 DetectorCameraView 는 지금처럼 active·liveness 가 바뀔 때만 다시 그려진다
  const handleFacesDetected = useCallback(
    (faces: Face[]) => {
      const width = viewWidthRef.current;
      // 지시 판정은 서버(src/utils/punch.ts)와 같이 넓이로 가장 큰 얼굴을 고른다. 얼굴 등록은 지금처럼 폭으로 고른다
      const size = (f: Face) => (liveness ? f.bounds.width * f.bounds.height : f.bounds.width);
      const face = faces.reduce<Face | undefined>(
        (largest, f) => (!largest || size(f) > size(largest) ? f : largest),
        undefined,
      );

      if (!face || width <= 0) {
        reportFaceRef.current?.(0);
        return;
      }

      if (!liveness) {
        reportFaceRef.current?.(face.bounds.width / width, toFaceSample(face, yawLeftSign));
        return;
      }

      const { x, y, width: w, height: h } = face.bounds;
      reportFaceRef.current?.(face.bounds.width / width, toFaceSample(face, yawLeftSign), {
        trackingId: face.trackingId,
        x,
        y,
        width: w,
        height: h,
      });
    },
    [liveness],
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
        photoOutput={photoOutput}
        onFacesDetected={handleFacesDetected}
      />
    </View>
  );
}

export default function FaceCamera(props: Readonly<FaceCameraProps>) {
  return <CameraGate>{(device) => <DetectorFaceCamera device={device} {...props} />}</CameraGate>;
}
