import { useContext } from 'react';

import { useKeepAwake } from 'expo-keep-awake';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import '@/app/global.css';
import AnimateAppLoader from '@/shared/loaders/app/AnimateAppLoader';
import AuthProvider, { AuthContext } from '@/shared/providers/auth/AuthProvider';
import I18nProvider from '@/shared/providers/i18n/I18nProvider';
import RQProvider from '@/shared/providers/queries/RQProvider';
import ThemeProvider from '@/shared/providers/theme/ThemeProvider';
import { useStore } from '@/shared/store/rootStore';

import { useColorScheme } from 'nativewind';

import './global.css';

export { ErrorBoundary } from 'expo-router';

const RootStackLayout = () => {
  // context
  const { isLoggedIn, isManager } = useContext(AuthContext);

  // hooks
  const { colorScheme } = useColorScheme();

  const isDark = colorScheme === 'dark';
  const statusBarStyle = isDark ? 'light' : 'dark';

  return (
    <>
      {/* Android 용. 'auto' 는 앱 테마가 아니라 RN useColorScheme 을 따라 시스템 테마가 남을 수 있다 */}
      <StatusBar style={statusBarStyle} animated />
      {/* iOS 는 react-native-screens 가 상단 바를 쥔다: 지정하지 않으면 'auto' 가 앱이 아닌 시스템 테마로 계산된다 */}
      <Stack
        screenOptions={{
          headerShown: false,
          statusBarStyle,
          contentStyle: { backgroundColor: isDark ? '#1b1b1b' : '#f1f1f1' },
        }}
      >
        {/*
          가드에 막혔을 때 갈 곳을 명시한다. 생략하면 expo-router 가 첫 화면을 자동으로 고르는데,
          (tabs) 레이아웃이 _layout.ios.tsx 처럼 플랫폼 파일이면 '/(tabs)/_layout.ios' 로 이동해 404 가 된다.
        */}
        <Stack.Protected guard={isLoggedIn && isManager} redirectTo={isLoggedIn ? '/forbidden' : '/login'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="punch/capture" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="punch/result" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="face-capture" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={isLoggedIn && !isManager} redirectTo={isLoggedIn ? '/' : '/login'}>
          <Stack.Screen name="forbidden" />
        </Stack.Protected>
        <Stack.Protected guard={!isLoggedIn} redirectTo={isManager ? '/' : '/forbidden'}>
          <Stack.Screen name="login" />
          <Stack.Screen name="callback" />
        </Stack.Protected>
      </Stack>
    </>
  );
};

/**
 * 렌더하는 동안 화면이 꺼지지 않는다. 출입구 공용 태블릿은 화면이 꺼지면 출근하는 사람이 버튼을 누를 수 없다.
 * 계속 켜 두면 디스플레이에 무리가 갈 수 있어 설정에서 끌 수 있다.
 */
const KeepAwake = () => {
  // hooks
  useKeepAwake();

  return null;
};

export default function RootLayout() {
  // store
  const keepAwake = useStore((store) => store.keepAwake);

  return (
    <ThemeProvider>
      {keepAwake && <KeepAwake />}
      <I18nProvider>
        <RQProvider>
          <AuthProvider>
            <AnimateAppLoader>
              <RootStackLayout />
            </AnimateAppLoader>
          </AuthProvider>
        </RQProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
