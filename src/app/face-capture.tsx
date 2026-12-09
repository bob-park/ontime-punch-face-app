import { useState } from 'react';

import { Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

import { Image } from 'expo-image';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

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
import { useTranslation } from 'react-i18next';

export default function FaceCapture() {
  // state
  const [faceVisible, setFaceVisible] = useState<boolean>(false);
  const [photo, setPhoto] = useState<CapturedPhoto>();
  const [errorKey, setErrorKey] = useState<FaceErrorKey>();

  // store
  const hasPin = useStore((store) => !!store.pin);
  const facesUnlocked = useStore((store) => store.facesUnlocked);

  // hooks
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { userId } = useLocalSearchParams<{ userId: string }>();

  // queries
  const { user } = useUserSummary({ id: userId });
  const { registerFace, isLoading } = useRegisterFace(
    { userUniqueId: userId },
    { onSuccess: () => router.back(), onError: (error) => setErrorKey(faceErrorKey(error.status)) },
  );

  // handle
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
        <FaceCamera active onFaceVisibleChange={setFaceVisible} onCapture={setPhoto} />

        <SafeAreaView className="absolute inset-0" pointerEvents="box-none">
          <View className="flex flex-row items-center gap-3 p-5" pointerEvents="box-none">
            <TouchableOpacity
              className="size-12 items-center justify-center rounded-full bg-black/50"
              accessibilityRole="button"
              accessibilityLabel={t('common.cancel')}
              onPress={() => router.back()}
            >
              <Ionicons name="close" size={28} color="#ffffff" />
            </TouchableOpacity>
            {user && (
              <View className="rounded-full bg-black/50 px-5 py-2.5">
                <Text className="text-lg font-semibold text-white">{user.username}</Text>
              </View>
            )}
          </View>

          <View className="flex-1 items-center justify-center" pointerEvents="none">
            <View
              className={
                // 얼굴이 감지되면 색뿐 아니라 굵기도 바뀐다 (색만으로 상태를 전하지 않는다)
                cx('aspect-[3/4] h-[62%] rounded-[32px]', {
                  'border-success-dark border-[6px]': faceVisible,
                  'border-4 border-white/70': !faceVisible,
                })
              }
            />
          </View>

          <View className="items-center p-8" pointerEvents="none">
            <View className="items-center gap-1 rounded-2xl bg-black/50 px-6 py-3">
              <Text className="text-xl font-semibold text-white">{t('capture.guide')}</Text>
              <Text className="text-base text-white/80">{t('capture.auto')}</Text>
            </View>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const caption =
    [user?.groups[0]?.group.name, user?.position?.name].filter(Boolean).join(' · ') || user?.email || user?.userId;

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full">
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
