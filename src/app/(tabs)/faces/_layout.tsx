import { View } from 'react-native';

import { Stack } from 'expo-router';

import PinGate from '@/domain/pin/components/PinGate';

export default function FacesLayout() {
  return (
    <View className="bg-body dark:bg-body-dark flex size-full">
      <PinGate>
        <Stack screenOptions={{ headerShown: false }} />
      </PinGate>
    </View>
  );
}
