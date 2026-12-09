import { Platform } from 'react-native';

import { NativeTabs } from 'expo-router/native-tabs';

import JsTabs from '@/shared/components/tabs/JsTabs';

import { useTranslation } from 'react-i18next';

function PhoneTabLayout() {
  const { t } = useTranslation();

  return (
    <NativeTabs
      backBehavior="history"
      labelStyle={{
        default: { fontSize: 10 },
      }}
    >
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Icon sf="clock" md="schedule" drawable="custom_android_drawable" />
        <NativeTabs.Trigger.Label>{t('tabs.home')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="faces">
        <NativeTabs.Trigger.Icon sf="faceid" md="familiar_face_and_zone" drawable="custom_android_drawable" />
        <NativeTabs.Trigger.Label>{t('tabs.faces')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Icon sf="person" md="person" drawable="custom_android_drawable" />
        <NativeTabs.Trigger.Label>{t('tabs.profile')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

export default function IosTabLayout() {
  // iPad 의 네이티브 탭은 위에 뜬다. 목업처럼 아래에 두기 위해 iPad 만 JS 탭을 쓴다.
  return Platform.OS === 'ios' && Platform.isPad ? <JsTabs floating /> : <PhoneTabLayout />;
}
