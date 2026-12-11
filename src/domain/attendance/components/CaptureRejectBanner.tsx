import { Text, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { useColorScheme } from 'nativewind';

export default function CaptureRejectBanner({ title, body }: Readonly<{ title: string; body?: string }>) {
  // hooks
  const { colorScheme } = useColorScheme();

  return (
    <View className="px-5" pointerEvents="none">
      {/* 카메라 위에서도 읽히도록 불투명한 바탕 위에 오류 muted 색을 얹는다 */}
      <View className="bg-body dark:bg-body-dark rounded-container overflow-hidden">
        <View
          className="bg-error-muted dark:bg-error-muted-dark flex-row items-center gap-4 px-5 py-4"
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
        >
          <Ionicons name="warning" size={32} color={colorScheme === 'dark' ? '#ffaea7' : '#a81c23'} />
          <View className="shrink gap-0.5">
            <Text
              className="text-error-text dark:text-error-text-dark text-xl font-semibold"
              lineBreakStrategyIOS="hangul-word"
              textBreakStrategy="balanced"
            >
              {title}
            </Text>
            {body && (
              <Text
                className="text-error-text dark:text-error-text-dark text-base"
                lineBreakStrategyIOS="hangul-word"
                textBreakStrategy="balanced"
              >
                {body}
              </Text>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}
