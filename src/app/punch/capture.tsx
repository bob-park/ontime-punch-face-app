import { useCallback, useEffect, useRef, useState } from 'react';

import { AccessibilityInfo, Platform, Text, TouchableOpacity, View } from 'react-native';

import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import LivenessGuide from '@/domain/attendance/components/LivenessGuide';
import { PunchResult, usePunch } from '@/domain/attendance/queries/punch';
import FaceCamera, { CapturedPhoto } from '@/shared/components/camera/FaceCamera';
import type { LivenessView } from '@/shared/components/camera/FaceCamera.types';
import { CAPTURE_IDLE_TIMEOUT_MS } from '@/shared/components/camera/constants';
import LoadingRing from '@/shared/components/loading/LoadingRing';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import usePunchSound from '@/shared/sound/usePunchSound';
import type { PunchKind } from '@/utils/punch';

import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

const FAILURE_NOTICE_MS = 2_000;

const FAILURE_KEYS: Record<Exclude<PunchResult, 'done'>, string> = {
  'no-face': 'capture.noFace',
  'no-location': 'capture.noLocation',
  error: 'capture.error',
};

export default function PunchCapture() {
  // ref
  const livenessViewRef = useRef<LivenessView>(undefined);

  // state
  const [faceVisible, setFaceVisible] = useState<boolean>(false);
  const [captured, setCaptured] = useState<boolean>(false);
  const [failure, setFailure] = useState<Exclude<PunchResult, 'done'>>();
  const [livenessView, setLivenessView] = useState<LivenessView>();
  const [livenessFailed, setLivenessFailed] = useState<boolean>(false);
  // 지시가 진행될 때마다(phase·순번 변화) 늘려 대기 시간 초과를 다시 센다
  const [livenessProgress, setLivenessProgress] = useState<number>(0);

  // hooks
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: PunchKind = params.kind === 'OUT' ? 'OUT' : 'IN';
  const { play } = usePunchSound();

  // queries
  const { punch } = usePunch();

  // useEffect
  useEffect(() => {
    if (captured || livenessFailed) {
      return;
    }

    const timeoutId = setTimeout(() => router.back(), CAPTURE_IDLE_TIMEOUT_MS);

    return () => clearTimeout(timeoutId);
  }, [captured, livenessFailed, livenessProgress]);

  useEffect(() => {
    if (!livenessFailed) {
      return;
    }

    play('failure');

    // accessibilityLiveRegion 은 Android 전용이라 iOS 는 직접 읽어 준다
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(t('liveness.failedTitle'));
    }

    const timeoutId = setTimeout(() => router.back(), FAILURE_NOTICE_MS);

    return () => clearTimeout(timeoutId);
  }, [livenessFailed]);

  // handle
  // active 가 false 가 되면 카메라는 onLivenessChange(undefined) 를 부르지 않으므로 여기서 지운다
  const handleLivenessClear = () => {
    livenessViewRef.current = undefined;
    setLivenessView(undefined);
  };

  const handleCapture = async (photo: CapturedPhoto) => {
    handleLivenessClear();
    setCaptured(true);

    const result = await punch(kind, photo);

    if (result === 'done') {
      router.replace('/punch/result');
      return;
    }

    setFailure(result);
    setTimeout(() => router.back(), FAILURE_NOTICE_MS);
  };

  // callback
  const handleLivenessChange = useCallback((next: LivenessView | undefined) => {
    const prev = livenessViewRef.current;

    // 지시 하나를 통과하면 순번이 늘거나 마지막 정면 확인으로 넘어간다
    if (prev && next && (next.index > prev.index || (next.phase === 'front' && prev.phase !== 'front'))) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    livenessViewRef.current = next;
    setLivenessView(next);

    if (next) {
      setLivenessProgress((count) => count + 1);
    }
  }, []);

  const handleLivenessFail = useCallback(() => {
    livenessViewRef.current = undefined;
    setLivenessView(undefined);
    setLivenessFailed(true);
  }, []);

  return (
    <View className="flex size-full bg-black">
      <FaceCamera
        active={!captured && !livenessFailed}
        liveness
        onFaceVisibleChange={setFaceVisible}
        onCapture={handleCapture}
        onLivenessChange={handleLivenessChange}
        onLivenessFail={handleLivenessFail}
      />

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

        {livenessFailed && (
          <View className="px-5" pointerEvents="none">
            {/* 카메라 위에서도 읽히도록 불투명한 바탕 위에 오류 muted 색을 얹는다 */}
            <View className="bg-body dark:bg-body-dark overflow-hidden rounded-2xl">
              <View
                className="bg-error-muted dark:bg-error-muted-dark flex-row items-center gap-4 px-5 py-4"
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
              >
                <Ionicons name="warning" size={32} color={colorScheme === 'dark' ? '#ffaea7' : '#a81c23'} />
                <View className="shrink gap-0.5">
                  <Text className="text-error-text dark:text-error-text-dark text-xl font-semibold">
                    {t('liveness.failedTitle')}
                  </Text>
                  <Text className="text-error-text dark:text-error-text-dark text-base">
                    {t('liveness.failedBody')}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {!captured && <LivenessGuide view={livenessView} faceVisible={faceVisible} failed={livenessFailed} />}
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
