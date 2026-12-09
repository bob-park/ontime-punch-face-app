const { getDefaultConfig } = require('expo/metro-config');
const { withNativewind } = require('nativewind/metro');

/** @type {import('expo/metro-config').MetroConfig} */
const config = withNativewind(getDefaultConfig(__dirname));

// react-native-css 는 모든 'react-native' import 를 자체 export 목록으로 바꾸는데, RN 0.88 에 추가된
// AssetRegistry 가 그 목록에 없어 expo-asset(아이콘 글꼴·이미지 asset)이 깨진다. expo-asset 만 원본을 쓰게 한다.
const nativewindResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) =>
  moduleName === 'react-native' && context.originModulePath.includes('/node_modules/expo-asset/')
    ? context.resolveRequest(context, moduleName, platform)
    : nativewindResolveRequest(context, moduleName, platform);

module.exports = config;
