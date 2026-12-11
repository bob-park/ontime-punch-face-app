// iOS 도 Android 와 같이 MLKit 얼굴 감지기(react-native-vision-camera-face-detector)를 링크한다.
// MLKit 은 Apple Silicon 시뮬레이터용 바이너리가 없어, 시뮬레이터 빌드에서는 NO_MLKIT=1 로 감지기를 뺀다:
//   cd ios && NO_MLKIT=1 pod install
//   NO_MLKIT=1 yarn ios
// 감지기가 빠진 빌드에서는 FaceCamera 가 "카메라를 사용할 수 없습니다" 안내만 보여 준다. 기기 빌드는 NO_MLKIT 없이 한다.
module.exports = {
  dependencies:
    process.env.NO_MLKIT === '1' ? { 'react-native-vision-camera-face-detector': { platforms: { ios: null } } } : {},
};
