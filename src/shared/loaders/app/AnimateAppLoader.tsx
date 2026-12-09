import { useEffect, useRef, useState } from 'react';

import { Animated, Text, View } from 'react-native';

import * as SplashScreen from 'expo-splash-screen';

import AppLogo from '@/shared/components/logo/AppLogo';
import delay from '@/utils/delay';

import cx from 'classnames';

SplashScreen.preventAutoHideAsync().catch(() => {});

function AnimatedSplashScreen({ children }: Readonly<{ children: React.ReactNode }>) {
  // ref
  const animation = useRef<Animated.Value>(new Animated.Value(1)).current;

  // state
  const [isAppReady, setIsAppReady] = useState<boolean>(false);

  // useEffect
  useEffect(() => {
    Animated.timing(animation, {
      toValue: 0,
      duration: 2_000,
      useNativeDriver: true,
    }).start(() => setIsAppReady(true));
  }, []);

  return (
    <View className="flex-1">
      {isAppReady ? (
        children
      ) : (
        <Animated.View
          className={cx('bg-body dark:bg-body-dark flex size-full flex-col items-center justify-center')}
          style={{ opacity: animation }}
          pointerEvents="none"
        >
          <AppLogo />

          <View className="">
            <Text className="text-content dark:text-content-dark text-4xl font-semibold">OnTime Punch Face</Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

export default function AnimateAppLoader({ children }: Readonly<{ children: React.ReactNode }>) {
  // state
  const [isSplashReady, setIsSplashReady] = useState<boolean>(false);

  // useEffect
  useEffect(() => {
    async function prepare() {
      await SplashScreen.hideAsync();

      await delay(1_000);

      setIsSplashReady(true);
    }

    prepare();
  }, []);

  if (!isSplashReady) {
    return null;
  }

  return <AnimatedSplashScreen>{children}</AnimatedSplashScreen>;
}
