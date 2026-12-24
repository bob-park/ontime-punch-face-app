import { use, useCallback, useState } from 'react';

import { ScrollView, Switch, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Svg, { ClipPath, Defs, G, Polygon, Rect } from 'react-native-svg';

import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import PinSetupModal, { type PinSetupMode } from '@/domain/pin/components/PinSetupModal';
import RoleBadge from '@/domain/users/components/RoleBadge';
import UserAvatar from '@/shared/components/avatar/UserAvatar';
import useFrontDepthDevice from '@/shared/components/camera/useFrontDepthDevice';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import useTabBarSpace from '@/shared/components/tabs/useTabBarSpace';
import { AuthContext } from '@/shared/providers/auth/AuthProvider';
import { ThemeContext, ThemePreference } from '@/shared/providers/theme/ThemeProvider';
import { useStore } from '@/shared/store/rootStore';
import { type LivenessMode, resolveLivenessMode } from '@/utils/livenessMode';

import cx from 'classnames';
import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

const THEME_OPTIONS: { key: ThemePreference; label: string }[] = [
  { key: 'system', label: 'profile.themeSystem' },
  { key: 'light', label: 'profile.themeLight' },
  { key: 'dark', label: 'profile.themeDark' },
];

// 미리보기는 그 테마의 색으로 고정한다(앱이 어느 테마든 같은 그림). 값은 Astryx body / accent.
const LIGHT = { body: '#f1f1f1', ink: '#000000', bar: '#1b1b1b' };
const DARK = { body: '#1b1b1b', ink: '#ffffff', bar: '#f1f1f1' };

const LIVENESS_OPTIONS: Record<LivenessMode, { label: string; desc: string; icon: keyof typeof Ionicons.glyphMap }> = {
  depth: { label: 'profile.livenessDepth', desc: 'profile.livenessDepthDesc', icon: 'layers-outline' },
  challenge: { label: 'profile.livenessChallenge', desc: 'profile.livenessChallengeDesc', icon: 'happy-outline' },
  off: { label: 'profile.livenessOff', desc: 'profile.livenessOffDesc', icon: 'ban-outline' },
};

// 아이콘 색. Astryx text-primary / text-secondary.
const ICON_LIGHT = { selected: '#000000', idle: '#474747' };
const ICON_DARK = { selected: '#ffffff', idle: '#9e9e9e' };

// 스위치 색. Astryx accent / border-emphasized / on-accent.
const SWITCH_LIGHT = { on: '#1b1b1b', off: '#d4d4d4', thumbOn: '#ffffff', thumbOff: '#ffffff' };
const SWITCH_DARK = { on: '#f1f1f1', off: '#525252', thumbOn: '#111111', thumbOff: '#ffffff' };

/** 테마를 작은 화면 그림으로 보여 준다. system 은 대각선으로 반씩. */
const ThemePreview = ({ theme }: Readonly<{ theme: ThemePreference }>) => {
  const base = theme === 'dark' ? DARK : LIGHT;

  return (
    <Svg width="100%" height="100%" viewBox="0 0 74 48" preserveAspectRatio="none">
      <Rect width={74} height={48} fill={base.body} />
      <Rect x={8} y={8} width={26} height={5} rx={2.5} fill={base.ink} opacity={0.5} />
      <Rect x={8} y={26} width={58} height={14} rx={4} fill={base.bar} opacity={0.35} />
      {theme === 'system' && (
        <>
          <Defs>
            <ClipPath id="half">
              <Polygon points="74,0 74,48 0,48" />
            </ClipPath>
          </Defs>
          <G clipPath="url(#half)">
            <Rect width={74} height={48} fill={DARK.body} />
            <Rect x={8} y={26} width={58} height={14} rx={4} fill={DARK.bar} opacity={0.35} />
          </G>
        </>
      )}
    </Svg>
  );
};

export default function Info() {
  // context
  const { theme, onUpdateTheme } = use(ThemeContext);
  const { userinfo, onLogout } = use(AuthContext);

  // state
  const [pinMode, setPinMode] = useState<PinSetupMode>();
  // PIN 확인을 기다리는 본인 확인 방식
  const [pendingMode, setPendingMode] = useState<LivenessMode>();

  // store
  const pin = useStore((store) => store.pin);
  const setFacesUnlocked = useStore((store) => store.setFacesUnlocked);
  const storedLivenessMode = useStore((store) => store.livenessMode);
  const setLivenessMode = useStore((store) => store.setLivenessMode);
  const keepAwake = useStore((store) => store.keepAwake);
  const setKeepAwake = useStore((store) => store.setKeepAwake);

  // hooks
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { colorScheme } = useColorScheme();
  const depthDevice = useFrontDepthDevice();

  // 다른 탭으로 나오면 얼굴 등록 탭을 다시 잠근다
  useFocusEffect(
    useCallback(() => {
      setFacesUnlocked(false);
    }, []),
  );

  const wide = width >= 768;
  const tabBarSpace = useTabBarSpace();
  const iconColors = colorScheme === 'dark' ? ICON_DARK : ICON_LIGHT;
  const switchColors = colorScheme === 'dark' ? SWITCH_DARK : SWITCH_LIGHT;
  const keepAwakeDesc = t(keepAwake ? 'profile.keepAwakeOnDesc' : 'profile.keepAwakeOffDesc');
  // 깊이 카메라가 없으면 TrueDepth 는 고를 수 없고, 저장 값이 depth 여도 실제 동작(지시)대로 보여 준다
  const livenessMode = resolveLivenessMode(storedLivenessMode, !!depthDevice);
  const livenessModes: LivenessMode[] = depthDevice ? ['depth', 'challenge', 'off'] : ['challenge', 'off'];

  // handle
  const handleLivenessPress = (mode: LivenessMode) => {
    if (mode === livenessMode) {
      return;
    }

    // PIN 이 있으면 맞게 입력해야 바뀐다
    pin ? setPendingMode(mode) : setLivenessMode(mode);
  };

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full" edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerClassName={cx('gap-4 px-4 pt-4', { 'grow flex-row px-8': wide })}
        contentContainerStyle={{ paddingBottom: tabBarSpace }}
        alwaysBounceVertical={false}
      >
        <View
          className={cx('bg-surface dark:bg-surface-dark rounded-container items-center justify-center gap-2 p-6', {
            'flex-[0.8]': wide,
          })}
        >
          <UserAvatar userUniqueId={userinfo?.sub} name={userinfo?.name} size={72} />
          <Text className="text-content dark:text-content-dark text-2xl font-semibold" numberOfLines={1}>
            {userinfo?.name}
          </Text>
          <Text className="text-content-secondary dark:text-content-secondary-dark text-base" numberOfLines={1}>
            {userinfo?.userId}
          </Text>
          {!!userinfo?.email && (
            <Text className="text-content-secondary dark:text-content-secondary-dark text-sm" numberOfLines={1}>
              {userinfo.email}
            </Text>
          )}
          <View>
            <RoleBadge role={userinfo?.role} />
          </View>
          <TouchableOpacity
            className="border-error dark:border-error-dark rounded-element mt-3 min-h-11 items-center justify-center border px-6"
            accessibilityRole="button"
            onPress={onLogout}
          >
            <Text className="text-error-text dark:text-error-text-dark text-base font-semibold">
              {t('common.logout')}
            </Text>
          </TouchableOpacity>
        </View>

        <View className={cx('gap-4', { 'flex-[1.2]': wide })}>
          <View className="bg-surface dark:bg-surface-dark rounded-container gap-3 p-5">
            <Text className="text-content-secondary dark:text-content-secondary-dark text-sm font-medium">
              {t('profile.theme')}
            </Text>
            <View className="flex-row justify-center gap-3" accessibilityRole="radiogroup">
              {THEME_OPTIONS.map((option) => {
                const selected = theme === option.key;

                return (
                  <TouchableOpacity
                    key={option.key}
                    className={cx('will-change-variable max-w-32 flex-1 items-center gap-2', {
                      '-translate-y-0.5': selected,
                    })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={t(option.label)}
                    activeOpacity={0.8}
                    onPress={() => onUpdateTheme(option.key)}
                  >
                    <View
                      className={cx('rounded-element aspect-[74/48] max-h-20 w-full overflow-hidden border-2', {
                        'border-accent dark:border-accent-dark': selected,
                        'border-divider dark:border-divider-dark': !selected,
                      })}
                    >
                      <ThemePreview theme={option.key} />
                    </View>
                    <Text
                      className={cx('text-sm', {
                        'text-content dark:text-content-dark font-semibold': selected,
                        'text-content-secondary dark:text-content-secondary-dark font-medium': !selected,
                      })}
                    >
                      {t(option.label)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View className="bg-surface dark:bg-surface-dark rounded-container flex-row items-center justify-between gap-3 p-5">
            <View className="flex-1">
              <Text className="text-content dark:text-content-dark text-base font-semibold">
                {t('profile.keepAwake')}
              </Text>
              <Text className="text-content-secondary dark:text-content-secondary-dark text-sm">{keepAwakeDesc}</Text>
            </View>
            <Switch
              // RN 이 iOS 에서 flex-start 를 기본으로 넣어 카드 위쪽으로 치우친다
              style={{ alignSelf: 'center' }}
              value={keepAwake}
              onValueChange={setKeepAwake}
              trackColor={{ true: switchColors.on, false: switchColors.off }}
              thumbColor={keepAwake ? switchColors.thumbOn : switchColors.thumbOff}
              ios_backgroundColor={switchColors.off}
              accessibilityLabel={t('profile.keepAwake')}
              accessibilityHint={keepAwakeDesc}
            />
          </View>

          <View className="bg-surface dark:bg-surface-dark rounded-container flex-row flex-wrap items-center justify-between gap-3 p-5">
            <View className="flex-1">
              <Text className="text-content dark:text-content-dark text-base font-semibold">{t('pin.setting')}</Text>
              <Text className="text-content-secondary dark:text-content-secondary-dark text-sm">
                {pin ? t('pin.settingOn', { count: pin.length }) : t('pin.settingOff')}
              </Text>
            </View>
            {pin ? (
              <View className="flex-row gap-2">
                <TouchableOpacity
                  className="border-divider dark:border-divider-dark rounded-element min-h-11 justify-center border px-4"
                  accessibilityRole="button"
                  onPress={() => setPinMode('change')}
                >
                  <Text className="text-content dark:text-content-dark text-base font-semibold">{t('pin.change')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  className="border-error dark:border-error-dark rounded-element min-h-11 justify-center border px-4"
                  accessibilityRole="button"
                  onPress={() => setPinMode('remove')}
                >
                  <Text className="text-error-text dark:text-error-text-dark text-base font-semibold">
                    {t('pin.remove')}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                className="bg-accent dark:bg-accent-dark rounded-element min-h-11 justify-center px-5"
                accessibilityRole="button"
                onPress={() => setPinMode('set')}
              >
                <Text className="text-on-accent dark:text-on-accent-dark text-base font-semibold">{t('pin.set')}</Text>
              </TouchableOpacity>
            )}
          </View>

          <View className="bg-surface dark:bg-surface-dark rounded-container gap-3 p-5">
            <View className="flex-row items-center justify-between gap-3">
              <Text className="text-content-secondary dark:text-content-secondary-dark text-sm font-medium">
                {t('profile.liveness')}
              </Text>
              {pin && (
                <View className="flex-row items-center gap-1">
                  <Ionicons name="lock-closed-outline" size={16} color={iconColors.idle} />
                  <Text className="text-content-secondary dark:text-content-secondary-dark text-sm">
                    {t('profile.livenessPin')}
                  </Text>
                </View>
              )}
            </View>
            <View className="flex-row justify-center gap-3" accessibilityRole="radiogroup">
              {livenessModes.map((mode) => {
                const option = LIVENESS_OPTIONS[mode];
                const selected = livenessMode === mode;

                return (
                  <TouchableOpacity
                    key={mode}
                    className={cx('will-change-variable max-w-32 flex-1 items-center gap-2', {
                      '-translate-y-0.5': selected,
                    })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={t(option.label)}
                    accessibilityHint={t(option.desc)}
                    activeOpacity={0.8}
                    onPress={() => handleLivenessPress(mode)}
                  >
                    <View
                      className={cx(
                        'bg-body dark:bg-body-dark rounded-element aspect-[74/48] max-h-20 w-full items-center justify-center border-2',
                        {
                          'border-accent dark:border-accent-dark': selected,
                          'border-divider dark:border-divider-dark': !selected,
                        },
                      )}
                    >
                      <Ionicons name={option.icon} size={28} color={selected ? iconColors.selected : iconColors.idle} />
                    </View>
                    <Text
                      className={cx('text-sm', {
                        'text-content dark:text-content-dark font-semibold': selected,
                        'text-content-secondary dark:text-content-secondary-dark font-medium': !selected,
                      })}
                    >
                      {t(option.label)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {/* 설명이 한 줄이든 두 줄이든 카드 높이가 같도록 두 줄 자리(text-sm 줄 높이 20 × 2)를 잡아 둔다 */}
            <Text
              className="text-content-secondary dark:text-content-secondary-dark min-h-10 text-center text-sm"
              lineBreakStrategyIOS="hangul-word"
              textBreakStrategy="balanced"
            >
              {t(LIVENESS_OPTIONS[livenessMode].desc)}
            </Text>
          </View>

          <View className="bg-surface dark:bg-surface-dark rounded-container flex-row items-center justify-between p-5">
            <Text className="text-content dark:text-content-dark text-base">{t('profile.version')}</Text>
            <Text className="text-content-secondary dark:text-content-secondary-dark text-base">
              {Constants.expoConfig?.version}
            </Text>
          </View>
        </View>
      </ScrollView>

      {pinMode && <PinSetupModal mode={pinMode} onClose={() => setPinMode(undefined)} />}
      {pendingMode && (
        <PinSetupModal
          mode="verify"
          onVerified={() => setLivenessMode(pendingMode)}
          onClose={() => setPendingMode(undefined)}
        />
      )}
    </SafeAreaView>
  );
}
