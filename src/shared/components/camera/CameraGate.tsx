import { useEffect, useState } from 'react';

import { Linking, Pressable, Text, View } from 'react-native';
import { CameraDevice, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';

import { useTranslation } from 'react-i18next';

import useFrontDepthDevice from './useFrontDepthDevice';

/** 카메라 권한과 전면 카메라(depth 면 전면 깊이 카메라)가 준비되면 children 을 그리고, 아니면 안내를 보여 준다. */
export default function CameraGate({
  depth,
  children,
}: Readonly<{ depth?: boolean; children: (device: CameraDevice) => React.ReactNode }>) {
  // state
  const [requested, setRequested] = useState<boolean>(false);

  // hooks
  const { t } = useTranslation();
  const frontDevice = useCameraDevice('front');
  const depthDevice = useFrontDepthDevice();
  const device = depth ? depthDevice : frontDevice;
  const { hasPermission, requestPermission } = useCameraPermission();

  // useEffect
  useEffect(() => {
    if (hasPermission) {
      return;
    }

    requestPermission().finally(() => setRequested(true));
  }, [hasPermission, requestPermission]);

  if (hasPermission && device) {
    return children(device);
  }

  const denied = !hasPermission && requested;

  return (
    <View className="bg-body dark:bg-body-dark flex size-full items-center justify-center gap-4 p-8">
      <Text className="text-content dark:text-content-dark text-center text-lg">
        {hasPermission ? t('camera.unavailable') : denied ? t('camera.denied') : t('camera.requesting')}
      </Text>
      {denied && (
        <Pressable
          className="bg-accent dark:bg-accent-dark rounded-element min-h-11 justify-center overflow-hidden px-6 py-3"
          accessibilityRole="button"
          onPress={() => Linking.openSettings()}
        >
          {({ pressed }) => (
            <>
              {/* 누른 상태: Astryx --color-neutral (#0000000F / #ffffff1A) 를 덮는다 */}
              {pressed && <View className="absolute inset-0 bg-[#0000000f] dark:bg-[#ffffff1a]" />}
              <Text className="text-on-accent dark:text-on-accent-dark text-base font-semibold">
                {t('camera.openSettings')}
              </Text>
            </>
          )}
        </Pressable>
      )}
    </View>
  );
}
