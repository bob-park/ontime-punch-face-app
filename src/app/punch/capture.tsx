import { useEffect, useState } from 'react';

import { Text, TouchableOpacity, View } from 'react-native';

import { useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { PunchResult, usePunch } from '@/domain/attendance/queries/punch';
import FaceCamera, { CapturedPhoto } from '@/shared/components/camera/FaceCamera';
import { CAPTURE_IDLE_TIMEOUT_MS } from '@/shared/components/camera/constants';
import LoadingRing from '@/shared/components/loading/LoadingRing';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import type { PunchKind } from '@/utils/punch';

import cx from 'classnames';
import { useTranslation } from 'react-i18next';

const FAILURE_NOTICE_MS = 2_000;

const FAILURE_KEYS: Record<Exclude<PunchResult, 'done'>, string> = {
  'no-face': 'capture.noFace',
  'no-location': 'capture.noLocation',
  error: 'capture.error',
};

export default function PunchCapture() {
  // state
  const [faceVisible, setFaceVisible] = useState<boolean>(false);
  const [captured, setCaptured] = useState<boolean>(false);
  const [failure, setFailure] = useState<Exclude<PunchResult, 'done'>>();

  // hooks
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: PunchKind = params.kind === 'OUT' ? 'OUT' : 'IN';

  // queries
  const { punch } = usePunch();

  // useEffect
  useEffect(() => {
    if (captured) {
      return;
    }

    const timeoutId = setTimeout(() => router.back(), CAPTURE_IDLE_TIMEOUT_MS);

    return () => clearTimeout(timeoutId);
  }, [captured]);

  // handle
  const handleCapture = async (photo: CapturedPhoto) => {
    setCaptured(true);

    const result = await punch(kind, photo);

    if (result === 'done') {
      router.replace('/punch/result');
      return;
    }

    setFailure(result);
    setTimeout(() => router.back(), FAILURE_NOTICE_MS);
  };

  return (
    <View className="flex size-full bg-black">
      <FaceCamera active={!captured} onFaceVisibleChange={setFaceVisible} onCapture={handleCapture} />

      <SafeAreaView className="absolute inset-0" pointerEvents="box-none">
        <View className="flex flex-row items-center gap-3 p-5" pointerEvents="box-none">
          <TouchableOpacity
            className="size-12 items-center justify-center rounded-full bg-black/50"
            accessibilityRole="button"
            accessibilityLabel={t('common.cancel')}
            disabled={captured}
            onPress={() => router.back()}
          >
            <Ionicons name="close" size={28} color="#ffffff" />
          </TouchableOpacity>
          <View className="rounded-full bg-black/50 px-5 py-2.5">
            <Text className="text-lg font-semibold text-white">{t(kind === 'IN' ? 'punch.in' : 'punch.out')}</Text>
          </View>
        </View>

        <View className="flex-1 items-center justify-center" pointerEvents="none">
          {!captured && (
            <View
              className={
                // 얼굴이 감지되면 색뿐 아니라 굵기도 바뀐다 (색만으로 상태를 전하지 않는다)
                cx('aspect-[3/4] h-[62%] rounded-[32px]', {
                  'border-success-dark border-[6px]': faceVisible,
                  'border-4 border-white/70': !faceVisible,
                })
              }
            />
          )}
        </View>

        <View className="items-center p-8" pointerEvents="none">
          {!captured && (
            <View className="items-center gap-1 rounded-2xl bg-black/50 px-6 py-3">
              <Text className="text-xl font-semibold text-white">{t('capture.guide')}</Text>
              <Text className="text-base text-white/80">{t('capture.auto')}</Text>
            </View>
          )}
        </View>
      </SafeAreaView>

      {captured && (
        <View className="absolute inset-0 items-center justify-center gap-4 bg-black/70 p-8">
          {!failure && <LoadingRing size={56} color="#ffffff" />}
          <Text className="text-center text-2xl font-semibold text-white" accessibilityLiveRegion="polite">
            {failure ? t(FAILURE_KEYS[failure]) : t('capture.checking')}
          </Text>
        </View>
      )}
    </View>
  );
}
