import { use } from 'react';

import { ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

import Constants from 'expo-constants';

import UserAvatar from '@/shared/components/avatar/UserAvatar';
import { SafeAreaView } from '@/shared/components/safe-area/SafeAreaView';
import { AuthContext } from '@/shared/providers/auth/AuthProvider';
import { ThemeContext, ThemePreference } from '@/shared/providers/theme/ThemeProvider';

import cx from 'classnames';
import { useTranslation } from 'react-i18next';

const THEME_OPTIONS: { key: ThemePreference; label: string }[] = [
  { key: 'light', label: 'profile.themeLight' },
  { key: 'dark', label: 'profile.themeDark' },
  { key: 'system', label: 'profile.themeSystem' },
];

export default function Info() {
  // context
  const { theme, onUpdateTheme } = use(ThemeContext);
  const { userinfo, onLogout } = use(AuthContext);

  // hooks
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  const wide = width >= 768;

  return (
    <SafeAreaView className="bg-body dark:bg-body-dark flex size-full" edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerClassName={cx('gap-4 px-4 pt-4 pb-28', { 'flex-1 flex-row px-8': wide })}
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
          <View className="bg-info-muted dark:bg-info-muted-dark rounded-inner px-2.5 py-1">
            <Text className="text-info-text dark:text-info-text-dark text-sm font-semibold">
              {t(`role.${userinfo?.role ?? 'ROLE_USER'}`)}
            </Text>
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
            <View className="bg-body dark:bg-body-dark rounded-element flex-row p-1" accessibilityRole="radiogroup">
              {THEME_OPTIONS.map((option) => (
                <TouchableOpacity
                  key={option.key}
                  className={cx('rounded-inner min-h-11 flex-1 items-center justify-center', {
                    'bg-surface dark:bg-surface-dark': theme === option.key,
                  })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: theme === option.key }}
                  onPress={() => onUpdateTheme(option.key)}
                >
                  <Text
                    className={cx('text-base font-semibold', {
                      'text-content dark:text-content-dark': theme === option.key,
                      'text-content-secondary dark:text-content-secondary-dark': theme !== option.key,
                    })}
                  >
                    {t(option.label)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View className="bg-surface dark:bg-surface-dark rounded-container flex-row items-center justify-between p-5">
            <Text className="text-content dark:text-content-dark text-base">{t('profile.version')}</Text>
            <Text className="text-content-secondary dark:text-content-secondary-dark text-base">
              {Constants.expoConfig?.version}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
