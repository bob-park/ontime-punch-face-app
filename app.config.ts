import { ConfigContext, ExpoConfig } from 'expo/config';

import { version } from './package.json';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'OnTime Punch Face',
  slug: 'ontime-punch-face-app',
  version,
  orientation: 'default',
  icon: './assets/images/icon.png',
  scheme: 'ontimepunchface',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    icon: './assets/expo.icon',
    bundleIdentifier: 'org.bobpark.ontime-punch-face-app',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription: '출퇴근 얼굴 인식을 위해 카메라를 사용합니다.',
    },
  },
  android: {
    package: 'org.bobpark.ontimepunchfaceapp',
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    permissions: [
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.CAMERA',
    ],
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-localization',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#208AEF',
        android: {
          image: './assets/images/splash-icon.png',
          imageWidth: 76,
        },
      },
    ],
    [
      'expo-location',
      {
        locationAlwaysAndWhenInUsePermission: 'Allow ${PRODUCT_NAME} to use your location.',
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic: true,
        },
        ios: {
          infoPlist: {
            NSAppTransportSecurity: {
              NSAllowsArbitraryLoads: true,
            },
          },
        },
      },
    ],
    'expo-audio',
    [
      'expo-image-picker',
      {
        photosPermission: '얼굴 등록에 쓸 사진을 고르기 위해 사진첩에 접근합니다.',
        cameraPermission: '출퇴근 얼굴 인식을 위해 카메라를 사용합니다.',
        microphonePermission: false,
      },
    ],
    'expo-font',
    'expo-secure-store',
    'expo-asset',
    'expo-image',
    'expo-status-bar',
    'expo-web-browser',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    router: {},
    eas: {
      projectId: '71f27d0f-eeb6-4ddf-b76f-ed760467953d',
    },
    auth: {
      host: process.env.AUTHORIZATION_HOST,
      clientId: process.env.AUTHORIZATION_CLIENT_ID,
      clientSecret: process.env.AUTHORIZATION_CLIENT_SECRET,
    },
  },
});
