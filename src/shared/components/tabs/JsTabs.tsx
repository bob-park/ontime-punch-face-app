import { Tabs } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import FloatingTabBar from '@/shared/components/tabs/FloatingTabBar';

import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

/** 아래에 떠 있는 탭 바를 쓰는 JS 탭 (Android, iPad). iPhone 은 네이티브 탭을 쓴다. */
export default function JsTabs() {
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          backgroundColor: isDark ? '#1b1b1b' : '#f1f1f1',
        },
      }}
    >
      <Tabs.Screen
        name="(home)"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons name={focused ? 'time' : 'time-outline'} size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="faces"
        options={{
          title: t('tabs.faces'),
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons name={focused ? 'scan' : 'scan-outline'} size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
