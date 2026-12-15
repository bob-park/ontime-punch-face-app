import { useEffect, useRef } from 'react';

import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useRouter } from 'expo-router';

import LeaveTimeCard from '@/domain/attendance/components/LeaveTimeCard';
import PunchOutcomeCard from '@/domain/attendance/components/PunchOutcomeCard';
import PunchPhoto from '@/domain/attendance/components/PunchPhoto';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import { useStore } from '@/shared/store/rootStore';
import { leaveTimeFor } from '@/utils/punch';

import { useTranslation } from 'react-i18next';

const AUTO_RETURN_MS = 5_000;

export default function PunchResult() {
  // store
  const lastPunch = useStore((store) => store.lastPunch);

  // hooks
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const remaining = useSharedValue(1);

  // 자동 복귀와 누름이 겹치거나 두 번 눌러도 한 번만 돌아간다
  const leftRef = useRef<boolean>(false);
  const handleBack = () => {
    if (leftRef.current) {
      return;
    }

    leftRef.current = true;
    router.back();
  };

  // useEffect
  useEffect(() => {
    if (!lastPunch) {
      handleBack();
      return;
    }

    remaining.value = withTiming(0, { duration: AUTO_RETURN_MS, easing: Easing.linear });

    const timeoutId = setTimeout(handleBack, AUTO_RETURN_MS);

    return () => clearTimeout(timeoutId);
  }, []);

  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: remaining.value }] }));

  if (!lastPunch) {
    return <View className="bg-body dark:bg-body-dark size-full" />;
  }

  const recordedCount = lastPunch.outcomes.filter((outcome) => outcome.status === 'recorded').length;
  const kindLabel = t(lastPunch.kind === 'IN' ? 'punch.in' : 'punch.out');
  const wide = width >= 768;
  const leaveAt = leaveTimeFor(lastPunch.kind, lastPunch.outcomes);

  return (
    <Pressable className="size-full" accessible={false} onPress={handleBack}>
      <SafeAreaView className="bg-body dark:bg-body-dark flex size-full">
        <View className={`flex-1 gap-5 p-6 ${wide ? 'flex-row' : 'flex-col'}`}>
          <PunchPhoto punch={lastPunch} />
          {/* 한 칸 배치에서 퇴근 시간 카드가 뜨면 사진을 1/3 로 줄여 사람 카드 자리를 남긴다 */}
          <View className={`gap-4 ${leaveAt && !wide ? 'flex-[2]' : 'flex-1'}`}>
            <Text className="text-content dark:text-content-dark text-3xl font-semibold" accessibilityRole="header">
              {recordedCount > 0 ? t('result.title', { count: recordedCount, kind: kindLabel }) : t('result.titleNone')}
            </Text>
            {leaveAt && <LeaveTimeCard at={lastPunch.at} leaveAt={leaveAt} />}
            <ScrollView contentContainerClassName="gap-3" showsVerticalScrollIndicator={false}>
              {lastPunch.outcomes.map((outcome, index) => (
                <PunchOutcomeCard
                  key={index}
                  outcome={outcome}
                  name={lastPunch.names[outcome.face.userUniqueId]}
                  kind={lastPunch.kind}
                  at={lastPunch.at}
                  index={index}
                  hideLeave={!!leaveAt}
                />
              ))}
            </ScrollView>
            <View className="gap-2">
              <Text
                className="text-content-secondary dark:text-content-secondary-dark text-center text-base"
                accessibilityRole="button"
                onPress={handleBack}
              >
                {t('result.back')}
              </Text>
              <View className="bg-accent-muted dark:bg-accent-muted-dark h-1.5 overflow-hidden rounded-full">
                <Animated.View
                  className="bg-accent dark:bg-accent-dark h-full w-full origin-left rounded-full"
                  style={[barStyle, { transformOrigin: 'left' }]}
                />
              </View>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </Pressable>
  );
}
