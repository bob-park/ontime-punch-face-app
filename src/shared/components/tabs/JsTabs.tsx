import { Tabs } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import FloatingTabBar from '@/shared/components/tabs/FloatingTabBar';

import { useColorScheme } from 'nativewind';
import { useTranslation } from 'react-i18next';

/** JS 탭. Android 는 기본 탭 바, iPad 는 아래에 떠 있는 탭 바(`floating`)로 쓴다. */
export default function JsTabs({ floating = false }: Readonly<{ floating?: boolean }>) {
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <Tabs
      backBehavior="history"
      tabBar={floating ? (props) => <FloatingTabBar {...props} /> : undefined}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: isDark ? '#f1f1f1' : '#1b1b1b',
        tabBarInactiveTintColor: isDark ? '#9e9e9e' : '#6a6a6a',
        tabBarItemStyle: {},
        tabBarLabelStyle: { fontSize: 10 },
        tabBarStyle: {
          backgroundColor: isDark ? '#262626' : '#ffffff',
          borderTopColor: isDark ? '#262626' : '#ffffff',
        },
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
