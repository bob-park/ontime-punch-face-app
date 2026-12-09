import { useEffect } from 'react';

import { View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useColorScheme } from 'nativewind';

interface LoadingRingProps {
  size?: number;
  /** 생략하면 테마의 글자색 */
  color?: string;
  className?: string;
}

const Ring = ({
  progress,
  phase,
  size,
  color,
}: Readonly<{ progress: SharedValue<number>; phase: number; size: number; color: string }>) => {
  const style = useAnimatedStyle(() => {
    const p = (progress.value + phase) % 1;

    return { opacity: 1 - p, transform: [{ scale: 0.2 + 0.8 * p }] };
  });

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: Math.max(2, size / 13),
          borderColor: color,
        },
        style,
      ]}
    />
  );
};

/** daisyUI `loading-ring` 모양의 로딩 표시. 고리 두 개가 안에서 밖으로 퍼지며 사라진다. */
export default function LoadingRing({ size = 40, color, className }: Readonly<LoadingRingProps>) {
  // hooks
  const { colorScheme } = useColorScheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  // useEffect
  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    progress.value = withRepeat(withTiming(1, { duration: 1_600, easing: Easing.bezier(0.2, 0.6, 0.4, 1) }), -1);
  }, [reducedMotion]);

  const ringColor = color ?? (colorScheme === 'dark' ? '#ffffff' : '#000000');

  return (
    <View className={className} style={{ alignItems: 'center' }} accessibilityRole="progressbar">
      <View style={{ width: size, height: size }}>
        {/* 동작 줄이기: 멈춘 고리 하나만 보여 준다 */}
        {reducedMotion ? (
          <View
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: Math.max(2, size / 13),
              borderColor: ringColor,
              opacity: 0.6,
            }}
          />
        ) : (
          <>
            <Ring progress={progress} phase={0} size={size} color={ringColor} />
            <Ring progress={progress} phase={0.5} size={size} color={ringColor} />
          </>
        )}
      </View>
    </View>
  );
}
