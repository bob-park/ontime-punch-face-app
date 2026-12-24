import { useEffect, useRef, useState } from 'react';

import { AccessibilityInfo, Pressable, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

import { Image } from 'expo-image';
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Ionicons } from '@expo/vector-icons';

import { useRegisterFace } from '@/domain/faces/queries/faces';
import { useUserSummary } from '@/domain/users/queries/users';
import UserAvatar from '@/shared/components/avatar/UserAvatar';
import FaceCamera, { CapturedPhoto } from '@/shared/components/camera/FaceCamera';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import { useStore } from '@/shared/store/rootStore';
import { type FaceErrorKey, faceErrorKey } from '@/utils/faceError';
import { isFacesLocked } from '@/utils/pin';

import cx from 'classnames';
import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

export default function FaceCapture() {
  // ref
  const shutterRef = useRef<() => boolean>(null);

  // state
  const [faceVisible, setFaceVisible] = useState<boolean>(false);
  // 권한 요청·거부·카메라 없음 안내 위에는 촬영 버튼을 그리지 않는다
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  // 버튼을 누른 뒤 사진이 나올 때까지
  const [capturing, setCapturing] = useState<boolean>(false);
  const [captureFailed, setCaptureFailed] = useState<boolean>(false);
  const [photo, setPhoto] = useState<CapturedPhoto>();
  const [errorKey, setErrorKey] = useState<FaceErrorKey>();

  // store
  const hasPin = useStore((store) => !!store.pin);
  const facesUnlocked = useStore((store) => store.facesUnlocked);

  // hooks
  const { t } = useTranslation();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { colorScheme } = useColorScheme();
  const { userId } = useLocalSearchParams<{ userId: string }>();

  // queries
  const { user } = useUserSummary({ id: userId });
  const { registerFace, isLoading } = useRegisterFace(
    { userUniqueId: userId },
    { onSuccess: () => router.back(), onError: (error) => setErrorKey(faceErrorKey(error.status)) },
  );

  const shutterReady = cameraReady && faceVisible && !capturing && !photo;

  // useEffect
  // 버튼이 켜진 것을 화면으로 볼 수 없는 사람에게 알린다
  useEffect(() => {
    if (shutterReady && !captureFailed) {
      AccessibilityInfo.announceForAccessibility(t('capture.shutterReady'));
    }
  }, [shutterReady]);

  const themeStatusBarStyle = colorScheme === 'dark' ? 'light' : 'dark';
  const cameraStatusBarStyle = cameraReady ? 'light' : themeStatusBarStyle;

  // handle
  const handleShutter = () => {
    if (!shutterRef.current?.()) {
      return;
    }

    setCaptureFailed(false);
    setCapturing(true);
  };

  const handleCapture = (captured: CapturedPhoto) => {
    setCapturing(false);
    setPhoto(captured);
  };

  const handleCaptureFail = () => {
    setCapturing(false);
    setCaptureFailed(true);
    AccessibilityInfo.announceForAccessibility(t('capture.shutterFailed'));
  };

  const handleRetake = () => {
    setErrorKey(undefined);
    setFaceVisible(false);
    setPhoto(undefined);
  };

  const handleRegister = () => {
    if (!photo) {
      return;
    }

    setErrorKey(undefined);
    registerFace({ imageUri: photo.uri });
  };

  // 이 화면은 탭 밖(루트)에 있어 주소로 바로 열 수 있다. PIN 으로 잠겨 있으면 얼굴 등록 탭의 입력 화면으로 보낸다
  if (isFacesLocked(hasPin, facesUnlocked)) {
    return <Redirect href="/faces" />;
  }

  if (!photo) {
    return (
      <View className="flex size-full bg-black">
        {/* 상단 바는 단계마다 지정한다: 화면 안에서 준 옵션은 렌더를 멈춰도 이전 값으로 돌아가지 않는다 */}
        <Stack.Screen options={{ statusBarStyle: cameraStatusBarStyle }} />
        <StatusBar style={cameraStatusBarStyle} />
        <FaceCamera
          active
          shutterRef={shutterRef}
          onFaceVisibleChange={setFaceVisible}
          onCapture={handleCapture}
          onCaptureFail={handleCaptureFail}
          onReady={() => setCameraReady(true)}
        />

        <SafeAreaView className="absolute inset-0" pointerEvents="box-none">
          {/* 가로 화면은 높이가 모자라 얼굴 틀이 작아지므로, 위쪽 줄을 띄워 그 높이까지 틀이 쓰게 한다 */}
          <View
            className={cx('flex flex-row items-center gap-3 p-5', { 'absolute top-0 left-0 z-10': width > height })}
            pointerEvents="box-none"
          >
            <TouchableOpacity
              className="size-12 items-center justify-center rounded-full bg-black/50"
              accessibilityRole="button"
              accessibilityLabel={t('common.cancel')}
              onPress={() => router.back()}
            >
              <Ionicons name="close" size={28} color="#ffffff" />
            </TouchableOpacity>
            {user && (
              <View className="rounded-full bg-black/70 px-5 py-2.5">
                <Text className="text-lg font-semibold text-white">{user.username}</Text>
              </View>
            )}
          </View>

          <View className="flex-1 items-center justify-center" pointerEvents="none">
            <View
              className={
                // 얼굴이 감지되면 색뿐 아니라 굵기도 바뀐다 (색만으로 상태를 전하지 않는다)
                cx('aspect-[3/4] h-[88%] rounded-[32px]', {
                  'border-success-dark border-[6px]': faceVisible,
                  'border-4 border-white/70': !faceVisible,
                })
              }
            />
          </View>

          {cameraReady && (
            <View className="items-center gap-5 p-8" pointerEvents="box-none">
              <View className="items-center gap-1 rounded-2xl bg-black/70 px-6 py-3" pointerEvents="none">
                <Text className="text-xl font-semibold text-white">{t('capture.guide')}</Text>
                <Text className="text-center text-base text-white/80">
                  {t(captureFailed ? 'capture.shutterFailed' : 'capture.manual')}
                </Text>
              </View>
              {/* 밝은 곳에서도 흰 버튼이 보이도록 어두운 원을 깐다 */}
              <View className="rounded-full bg-black/70 p-2">
                <Pressable
                  className={cx('size-20 rounded-full border-4 border-white p-1 active:opacity-70', {
                    'opacity-40': !shutterReady,
                  })}
                  accessibilityRole="button"
                  accessibilityLabel={t('capture.shutter')}
                  accessibilityState={{ disabled: !shutterReady, busy: capturing }}
                  disabled={!shutterReady}
                  onPress={handleShutter}
                >
                  <View className="flex-1 rounded-full bg-white" />
                </Pressable>
              </View>
            </View>
          )}
        </SafeAreaView>
      </View>
    );
  }

  const caption =
    [user?.groups[0]?.group.name, user?.position?.name].filter(Boolean).join(' · ') || user?.email || user?.userId;

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full">
      <Stack.Screen options={{ statusBarStyle: themeStatusBarStyle }} />
      <View className={cx('flex-1 gap-5 p-5', { 'flex-row': width >= 768 })}>
        <View className="rounded-element flex-[1.3] overflow-hidden bg-black">
          {/* 저장되는 사진 그대로 보여 준다(좌우 반전 없음) */}
          <Image style={{ flex: 1 }} source={{ uri: photo.uri }} contentFit="contain" accessible={false} />
        </View>

        <View className={cx('justify-center gap-3', { 'flex-1': width >= 768 })}>
          <Text className="text-content-secondary dark:text-content-secondary-dark text-sm font-medium">
            {t('faces.preview.target')}
          </Text>
          <View className="flex-row items-center gap-3">
            <UserAvatar userUniqueId={userId} name={user?.username} size={48} />
            <View className="flex-1">
              <Text className="text-content dark:text-content-dark text-xl font-semibold" numberOfLines={1}>
                {user?.username ?? ' '}
              </Text>
              <Text className="text-content-secondary dark:text-content-secondary-dark text-sm" numberOfLines={1}>
                {caption}
              </Text>
            </View>
          </View>
          <Text className="text-content-secondary dark:text-content-secondary-dark text-base">
            {t('faces.preview.check')}
          </Text>

          {errorKey && (
            <View
              className="bg-error-muted dark:bg-error-muted-dark rounded-element p-3"
              accessibilityLiveRegion="polite"
            >
              <Text className="text-error-text dark:text-error-text-dark text-base font-medium">{t(errorKey)}</Text>
            </View>
          )}

          <TouchableOpacity
            className="bg-accent dark:bg-accent-dark rounded-element min-h-12 items-center justify-center px-4"
            accessibilityRole="button"
            disabled={isLoading}
            onPress={handleRegister}
          >
            <Text className="text-on-accent dark:text-on-accent-dark text-base font-semibold">
              {t(isLoading ? 'faces.registering' : 'faces.preview.register')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="border-divider dark:border-divider-dark bg-surface dark:bg-surface-dark rounded-element min-h-12 items-center justify-center border px-4"
            accessibilityRole="button"
            disabled={isLoading}
            onPress={handleRetake}
          >
            <Text className="text-content dark:text-content-dark text-base font-semibold">
              {t('faces.preview.retake')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="min-h-11 items-center justify-center"
            accessibilityRole="button"
            disabled={isLoading}
            onPress={() => router.back()}
          >
            <Text className="text-content-secondary dark:text-content-secondary-dark text-base font-medium">
              {t('common.cancel')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}
