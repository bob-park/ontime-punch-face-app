import { useCallback, useEffect, useRef, useState } from 'react';

import { AccessibilityInfo, Platform, Pressable, Text, View } from 'react-native';

import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Ionicons } from '@expo/vector-icons';

import CaptureRejectBanner from '@/domain/attendance/components/CaptureRejectBanner';
import LivenessGuide from '@/domain/attendance/components/LivenessGuide';
import { PunchResult, usePunch } from '@/domain/attendance/queries/punch';
import FaceCamera, { CapturedPhoto } from '@/shared/components/camera/FaceCamera';
import type { LivenessView } from '@/shared/components/camera/FaceCamera.types';
import { CAPTURE_IDLE_TIMEOUT_MS } from '@/shared/components/camera/constants';
import useFrontDepthDevice from '@/shared/components/camera/useFrontDepthDevice';
import LoadingRing from '@/shared/components/loading/LoadingRing';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import usePunchSound from '@/shared/sound/usePunchSound';
import { useStore } from '@/shared/store/rootStore';
import { resolveLivenessMode } from '@/utils/livenessMode';
import type { PunchKind } from '@/utils/punch';

import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

const FAILURE_NOTICE_MS = 2_000;
// 화면 읽기를 쓰는 사람은 안내를 끝까지 들을 수 있도록 더 오래 보여 준다
const SCREEN_READER_NOTICE_SCALE = 3;

// accessibilityLiveRegion 은 Android 전용이라 iOS 는 직접 읽어 준다
const announce = (message: string) => {
  if (Platform.OS === 'ios') {
    AccessibilityInfo.announceForAccessibility(message);
  }
};

// 안내를 보여 준 뒤 화면을 닫는다. 돌려주는 함수를 부르면 닫지 않는다
const closeAfterNotice = (close: () => void) => {
  let cancelled = false;
  // 화면 읽기 여부를 알 수 없어도 닫히도록 먼저 기본 시간으로 건다
  let timeoutId = setTimeout(close, FAILURE_NOTICE_MS);

  AccessibilityInfo.isScreenReaderEnabled()
    .then((screenReader) => {
      if (screenReader && !cancelled) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(close, FAILURE_NOTICE_MS * SCREEN_READER_NOTICE_SCALE);
      }
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    clearTimeout(timeoutId);
  };
};

const FAILURE_KEYS: Record<Exclude<PunchResult, 'done'>, string> = {
  'no-face': 'capture.noFace',
  'no-location': 'capture.noLocation',
  error: 'capture.error',
};

type Rejection = 'liveness' | 'flat' | 'far' | 'unknown';

const REJECT_KEYS: Record<Rejection, { title: string; body?: string }> = {
  liveness: { title: 'liveness.failedTitle' },
  flat: { title: 'depth.spoofTitle' },
  far: { title: 'depth.farTitle', body: 'depth.farBody' },
  unknown: { title: 'depth.unknownTitle', body: 'depth.unknownBody' },
};

export default function PunchCapture() {
  // ref
  const livenessViewRef = useRef<LivenessView>(undefined);
  const cancelCloseRef = useRef<() => void>(undefined);

  // state
  const [faceVisible, setFaceVisible] = useState<boolean>(false);
  const [captured, setCaptured] = useState<boolean>(false);
  const [failure, setFailure] = useState<Exclude<PunchResult, 'done'>>();
  const [livenessView, setLivenessView] = useState<LivenessView>();
  const [rejected, setRejected] = useState<Rejection>();
  // 권한 요청·거부·카메라 없음 안내 위에는 안내선을 그리지 않는다
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  // 지시가 진행될 때마다(phase·순번 변화) 늘려 대기 시간 초과를 다시 센다
  const [livenessProgress, setLivenessProgress] = useState<number>(0);

  // store
  const livenessMode = useStore((store) => store.livenessMode);

  // hooks
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: PunchKind = params.kind === 'OUT' ? 'OUT' : 'IN';
  const { play } = usePunchSound();
  const depthDevice = useFrontDepthDevice();
  // 저장된 설정이 depth 여도 전면 깊이 카메라가 없으면 지시로 돌아간다
  const mode = resolveLivenessMode(livenessMode, !!depthDevice);
  const { colorScheme } = useColorScheme();
  const statusBarStyle = cameraReady || colorScheme === 'dark' ? 'light' : 'dark';

  // queries
  const { punch } = usePunch();

  // useEffect
  useEffect(() => {
    if (captured || rejected) {
      return;
    }

    const timeoutId = setTimeout(() => router.back(), CAPTURE_IDLE_TIMEOUT_MS);

    return () => clearTimeout(timeoutId);
  }, [captured, rejected, livenessProgress]);

  useEffect(() => {
    if (!rejected) {
      return;
    }

    play('failure');

    const { title, body } = REJECT_KEYS[rejected];

    announce(body ? `${t(title)} ${t(body)}` : t(title));

    return closeAfterNotice(() => router.back());
  }, [rejected]);

  // 실패 안내 중에 화면을 나가면 뒤늦게 router.back() 이 불리지 않게 한다
  useEffect(() => () => cancelCloseRef.current?.(), []);

  const rejectBody = rejected && REJECT_KEYS[rejected].body;

  // handle
  // active 가 false 가 되면 카메라는 onLivenessChange(undefined) 를 부르지 않으므로 여기서 지운다
  const handleLivenessClear = () => {
    livenessViewRef.current = undefined;
    setLivenessView(undefined);
  };

  const handleCapture = async (photo: CapturedPhoto) => {
    handleLivenessClear();
    setCaptured(true);
    announce(t('capture.checking'));

    const result = await punch(kind, photo);

    if (result === 'done') {
      router.replace('/punch/result');
      return;
    }

    setFailure(result);
    announce(t(FAILURE_KEYS[result]));
    cancelCloseRef.current = closeAfterNotice(() => router.back());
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
    setRejected('liveness');
  }, []);

  const handleDepthReject = useCallback((verdict: Exclude<Rejection, 'liveness'>) => setRejected(verdict), []);

  const handleCameraReady = useCallback(() => setCameraReady(true), []);

  return (
    <View className="flex size-full bg-black">
      {/* 카메라가 보이면 배경이 검고, 권한·카메라 없음 안내는 앱 배경이다 */}
      <Stack.Screen options={{ statusBarStyle }} />
      <StatusBar style={statusBarStyle} />
      <FaceCamera
        active={!captured && !rejected}
        depth={mode === 'depth'}
        liveness={mode === 'challenge'}
        onFaceVisibleChange={setFaceVisible}
        onCapture={handleCapture}
        onLivenessChange={handleLivenessChange}
        onLivenessFail={handleLivenessFail}
        onDepthReject={handleDepthReject}
        onReady={handleCameraReady}
      />

      <SafeAreaView className="absolute inset-0" pointerEvents="box-none">
        <View className="flex flex-row items-center gap-3 p-5" pointerEvents="box-none">
          <Pressable
            className="size-12 items-center justify-center rounded-full bg-black/50 active:bg-black/70"
            accessibilityRole="button"
            accessibilityLabel={t('common.cancel')}
            disabled={captured}
            onPress={() => router.back()}
          >
            <Ionicons name="close" size={28} color="#ffffff" />
          </Pressable>
          <View className="rounded-full bg-black/70 px-5 py-2.5">
            <Text className="text-lg font-semibold text-white">{t(kind === 'IN' ? 'punch.in' : 'punch.out')}</Text>
          </View>
        </View>

        {rejected && <CaptureRejectBanner title={t(REJECT_KEYS[rejected].title)} body={rejectBody && t(rejectBody)} />}

        {!captured && cameraReady && (
          <LivenessGuide view={livenessView} faceVisible={faceVisible} failed={!!rejected} />
        )}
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
