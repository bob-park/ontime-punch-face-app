import { useRef } from 'react';

import { View } from 'react-native';
import { CameraDevice, usePhotoOutput } from 'react-native-vision-camera';
import { Camera, Face } from 'react-native-vision-camera-face-detector';

import CameraGate from './CameraGate';
import { CapturedPhoto, FaceCameraProps } from './FaceCamera.types';
import useFaceTrigger from './useFaceTrigger';

export type { CapturedPhoto };

// Android: MLKit 얼굴 감지
function AndroidFaceCamera({
  device,
  active,
  onFaceVisibleChange,
  onCapture,
}: Readonly<FaceCameraProps & { device: CameraDevice }>) {
  // ref
  const viewWidthRef = useRef<number>(0);

  // hooks
  const photoOutput = usePhotoOutput({ containerFormat: 'jpeg' });
  const { reportFaceRatio } = useFaceTrigger({
    active,
    onFaceVisibleChange,
    onCapture,
    takePhoto: () => photoOutput.capturePhotoToFile({}, {}),
  });

  // handle
  const handleFacesDetected = (faces: Face[]) => {
    const width = viewWidthRef.current;

    reportFaceRatio(width > 0 ? Math.max(0, ...faces.map((face) => face.bounds.width / width)) : 0);
  };

  return (
    <View
      className="size-full"
      onLayout={(e) => {
        viewWidthRef.current = e.nativeEvent.layout.width;
      }}
    >
      <Camera
        style={{ flex: 1 }}
        device={device}
        isActive={active}
        autoMode
        cameraFacing="front"
        performanceMode="fast"
        outputs={[photoOutput]}
        onFacesDetected={handleFacesDetected}
        onError={(error) => console.error(error)}
      />
    </View>
  );
}

export default function FaceCamera(props: Readonly<FaceCameraProps>) {
  return <CameraGate>{(device) => <AndroidFaceCamera device={device} {...props} />}</CameraGate>;
}
