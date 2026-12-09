import { NativeTabs } from 'expo-router/native-tabs';

import { useTranslation } from 'react-i18next';

export default function IosTabLayout() {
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
