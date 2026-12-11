import { useCallback, useContext, useRef } from 'react';

import { Linking, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

import { useFocusEffect, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import PunchButton from '@/domain/attendance/components/PunchButton';
import RecentPunchList from '@/domain/attendance/components/RecentPunchList';
import RoleBadge from '@/domain/users/components/RoleBadge';
import UserAvatar from '@/shared/components/avatar/UserAvatar';
import Clock from '@/shared/components/clock/Clock';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import useTabBarSpace from '@/shared/components/tabs/useTabBarSpace';
import useCurrentLocation from '@/shared/location/useCurrentLocation';
import { AuthContext } from '@/shared/providers/auth/AuthProvider';
import { useStore } from '@/shared/store/rootStore';
import type { PunchKind } from '@/utils/punch';

import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

const WIDE = 1024;
const MEDIUM = 768;
// 칸으로 나누는 배치는 스크롤이 없다. 이보다 낮은 화면(폰 가로)은 쌓아서 스크롤한다
const MIN_COLUMN_HEIGHT = 600;

export default function Home() {
  // context
  const { userinfo } = useContext(AuthContext);

  // ref
  const lastPushAtRef = useRef<number>(0);

  // store
  const setFacesUnlocked = useStore((store) => store.setFacesUnlocked);

  // hooks
  const { t } = useTranslation();
  const router = useRouter();

  // 다른 탭으로 나오면 얼굴 등록 탭을 다시 잠근다
  useFocusEffect(
    useCallback(() => {
      setFacesUnlocked(false);
    }, []),
  );
  const { width, height } = useWindowDimensions();
  const tabBarSpace = useTabBarSpace();
  const tall = height >= MIN_COLUMN_HEIGHT;
  const { colorScheme } = useColorScheme();
  const { address, status } = useCurrentLocation();

  const isDark = colorScheme === 'dark';
  const iconColor = isDark ? '#9e9e9e' : '#474747';
  const locationBlocked = status === 'denied' || status === 'unavailable';

  // handle
  const handlePunch = (kind: PunchKind) => {
    // 빠르게 두 번 누르면 촬영 화면이 두 개 쌓여 요청이 두 번 나간다
    if (locationBlocked || Date.now() - lastPushAtRef.current < 1_000) {
      return;
    }

    lastPushAtRef.current = Date.now();

    router.push({ pathname: '/punch/capture', params: { kind } });
  };

  const locationText =
    address ?? t(locationBlocked || address === null ? 'home.locationUnknown' : 'home.locationLoading');

  const info = (
    <>
      <View className="bg-surface dark:bg-surface-dark rounded-container justify-center p-6 md:flex-1">
        <Clock compact={width < WIDE} />
      </View>
      <View className="bg-surface dark:bg-surface-dark rounded-container flex flex-row items-center gap-3 p-5">
        <Ionicons name="location-outline" size={26} color={iconColor} />
        <View className="flex-1">
          <Text className="text-content-secondary dark:text-content-secondary-dark text-sm font-medium">
            {t('home.location')}
          </Text>
          <Text className="text-content dark:text-content-dark text-lg font-semibold" numberOfLines={2}>
            {locationText}
          </Text>
        </View>
      </View>
      <View className="bg-surface dark:bg-surface-dark rounded-container flex flex-row items-center gap-3 p-5">
        <UserAvatar userUniqueId={userinfo?.sub} name={userinfo?.name} />
        <View className="flex-1">
          <Text className="text-content-secondary dark:text-content-secondary-dark text-sm font-medium">
            {t('home.account')}
          </Text>
          <View className="flex-row items-center gap-2">
            <Text className="text-content dark:text-content-dark shrink text-lg font-semibold" numberOfLines={1}>
              {userinfo?.name}
            </Text>
            <RoleBadge role={userinfo?.role} />
          </View>
        </View>
      </View>
    </>
  );

  const buttons = (
    <>
      {locationBlocked && (
        <View className="bg-warning-muted dark:bg-warning-muted-dark rounded-container gap-3 p-4">
          <Text className="text-warning-text dark:text-warning-text-dark text-base font-semibold">
            {t('home.locationRequired')}
          </Text>
          <TouchableOpacity
            className="bg-surface dark:bg-surface-dark rounded-element min-h-11 items-center justify-center px-4"
            onPress={() => Linking.openSettings()}
          >
            <Text className="text-content dark:text-content-dark text-base font-semibold">
              {t('camera.openSettings')}
            </Text>
          </TouchableOpacity>
        </View>
      )}
      <PunchButton
        kind="IN"
        compact={width < MEDIUM || !tall}
        disabled={locationBlocked}
        onPress={() => handlePunch('IN')}
      />
      <PunchButton
        kind="OUT"
        compact={width < MEDIUM || !tall}
        disabled={locationBlocked}
        onPress={() => handlePunch('OUT')}
      />
    </>
  );

  if (width >= WIDE && tall) {
    return (
      <SafeAreaView className="bg-body dark:bg-body-dark flex size-full" edges={['top', 'left', 'right']}>
        <View className="flex-1 flex-row gap-5 px-8 pt-4" style={{ paddingBottom: tabBarSpace }}>
          <View className="flex-[1.05] gap-4">{info}</View>
          <View className="flex-[0.9] gap-4">{buttons}</View>
          <View className="flex-1">
            <RecentPunchList />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (width >= MEDIUM && tall) {
    return (
      <SafeAreaView className="bg-body dark:bg-body-dark flex size-full" edges={['top', 'left', 'right']}>
        <View className="flex-1 flex-row gap-5 px-6 pt-4" style={{ paddingBottom: tabBarSpace }}>
          <View className="flex-[1.1] gap-4">
            {info}
            <View className="flex-[2] gap-4">{buttons}</View>
          </View>
          <View className="flex-[0.9]">
            <RecentPunchList />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full" edges={['top', 'left', 'right']}>
      <ScrollView contentContainerClassName="gap-3 px-4 pt-2" contentContainerStyle={{ paddingBottom: tabBarSpace }}>
        {info}
        <View className="min-h-64 gap-3">{buttons}</View>
        <View className="min-h-48">
          <RecentPunchList limit={5} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
