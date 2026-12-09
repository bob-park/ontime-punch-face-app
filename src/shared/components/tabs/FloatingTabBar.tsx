import { useEffect } from 'react';

import { Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import cx from 'classnames';
import { useColorScheme } from 'nativewind';

const ITEM_WIDTH = 112;
const ITEM_HEIGHT = 56;
const GAP = 4;
const PADDING = 6;

/**
 * iPad·Android 용 아래에 떠 있는 탭 바. iPadOS 18+ 의 네이티브 탭(UITabBarController)은 넓은 화면에서 항상 위에 뜨고
 * expo-router NativeTabs 에는 아래로 내리는 옵션이 없어서 직접 그린다.
 */
export default function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: Readonly<BottomTabBarProps>) {
  // hooks
  const { colorScheme } = useColorScheme();

  const isDark = colorScheme === 'dark';
  const glass = isLiquidGlassAvailable();

  // 선택 표시(물방울): 누른 탭으로 스프링처럼 미끄러지고, 움직이는 동안 가로로 살짝 늘어났다 돌아온다
  const offset = useSharedValue(state.index * (ITEM_WIDTH + GAP));
  const stretch = useSharedValue(1);

  useEffect(() => {
    offset.value = withSpring(state.index * (ITEM_WIDTH + GAP), { damping: 18, stiffness: 220, mass: 0.9 });
    stretch.value = withSequence(withTiming(1.18, { duration: 140 }), withSpring(1, { damping: 12, stiffness: 200 }));
  }, [state.index]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }, { scaleX: stretch.value }, { scaleY: 2 - stretch.value }],
  }));

  return (
    <View
      className="absolute inset-x-0 items-center"
      style={{ bottom: Math.max(insets.bottom, 16) }}
      pointerEvents="box-none"
    >
      <GlassView
        glassEffectStyle="regular"
        colorScheme={isDark ? 'dark' : 'light'}
        isInteractive
        style={[
          { flexDirection: 'row', gap: 4, padding: 6, borderRadius: 999 },
          // Liquid Glass 는 iOS 26+ 만 된다. Android 와 이전 iOS 는 같은 모양의 반투명 면으로 대신한다.
          !glass && {
            backgroundColor: isDark ? '#262626f2' : '#fffffff2',
            borderWidth: 1,
            borderColor: isDark ? '#525252' : '#ffffff',
            boxShadow: '0 6px 24px rgba(0, 0, 0, 0.12)',
          },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: PADDING,
              top: PADDING,
              width: ITEM_WIDTH,
              height: ITEM_HEIGHT,
              borderRadius: ITEM_HEIGHT / 2,
              backgroundColor: isDark ? '#ffffff1f' : '#0000000f',
            },
            indicatorStyle,
          ]}
        />
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const color = focused ? (isDark ? '#f1f1f1' : '#1b1b1b') : isDark ? '#9e9e9e' : '#6a6a6a';

          const handlePress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });

            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              className="items-center justify-center gap-0.5 rounded-full"
              style={{ width: ITEM_WIDTH, height: ITEM_HEIGHT }}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.title}
              onPress={handlePress}
            >
              {options.tabBarIcon?.({ focused, color, size: 24 })}
              <Text className={cx('text-xs', focused ? 'font-semibold' : 'font-medium')} style={{ color }}>
                {options.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </GlassView>
    </View>
  );
}
