import { use, useCallback, useState } from 'react';

import { Pressable, ScrollView, Switch, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Svg, { ClipPath, Defs, G, Polygon, Rect } from 'react-native-svg';

import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';

import PinSetupModal, { type PinSetupMode } from '@/domain/pin/components/PinSetupModal';
import RoleBadge from '@/domain/users/components/RoleBadge';
import UserAvatar from '@/shared/components/avatar/UserAvatar';
import useFrontDepthDevice from '@/shared/components/camera/useFrontDepthDevice';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import useTabBarSpace from '@/shared/components/tabs/useTabBarSpace';
import { AuthContext } from '@/shared/providers/auth/AuthProvider';
import { ThemeContext, ThemePreference } from '@/shared/providers/theme/ThemeProvider';
import { useStore } from '@/shared/store/rootStore';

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

// 스위치 색. 켜짐 = Astryx accent / on-accent, 꺼짐 트랙 = accent-muted.
// off 는 Astryx --color-border-control
const SWITCH_LIGHT = { off: '#848484', on: '#1b1b1b', thumbOn: '#ffffff', thumbOff: '#ffffff' };
const SWITCH_DARK = { off: '#777777', on: '#f1f1f1', thumbOn: '#111111', thumbOff: '#ffffff' };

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

  // store
  const pin = useStore((store) => store.pin);
  const setFacesUnlocked = useStore((store) => store.setFacesUnlocked);
  const depthCheck = useStore((store) => store.depthCheck);
  const setDepthCheck = useStore((store) => store.setDepthCheck);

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
  const switchColors = colorScheme === 'dark' ? SWITCH_DARK : SWITCH_LIGHT;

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

          {depthDevice && (
            // 줄 전체를 하나의 스위치로 읽고 누르게 한다. 안의 Switch 는 손으로 눌러도 되지만 화면 읽기에서는 숨긴다
            <Pressable
              className="bg-surface dark:bg-surface-dark rounded-container flex-row items-center gap-3 p-5"
              accessibilityRole="switch"
              accessibilityState={{ checked: depthCheck }}
              accessibilityLabel={t('profile.depthCheck')}
              accessibilityHint={t('profile.depthCheckDesc')}
              onPress={() => setDepthCheck(!depthCheck)}
            >
              <View className="flex-1">
                <Text className="text-content dark:text-content-dark text-base font-semibold">
                  {t('profile.depthCheck')}
                </Text>
                <Text
                  className="text-content-secondary dark:text-content-secondary-dark text-sm"
                  lineBreakStrategyIOS="hangul-word"
                  textBreakStrategy="balanced"
                >
                  {t('profile.depthCheckDesc')}
                </Text>
              </View>
              <Switch
                value={depthCheck}
                onValueChange={setDepthCheck}
                importantForAccessibility="no"
                accessibilityElementsHidden
                trackColor={{ false: switchColors.off, true: switchColors.on }}
                ios_backgroundColor={switchColors.off}
                thumbColor={depthCheck ? switchColors.thumbOn : switchColors.thumbOff}
              />
            </Pressable>
          )}

          <View className="bg-surface dark:bg-surface-dark rounded-container flex-row items-center justify-between p-5">
            <Text className="text-content dark:text-content-dark text-base">{t('profile.version')}</Text>
            <Text className="text-content-secondary dark:text-content-secondary-dark text-base">
              {Constants.expoConfig?.version}
            </Text>
          </View>
        </View>
      </ScrollView>

      {pinMode && <PinSetupModal mode={pinMode} onClose={() => setPinMode(undefined)} />}
    </SafeAreaView>
  );
}
