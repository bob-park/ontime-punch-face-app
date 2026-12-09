import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';

import { styled } from 'nativewind';

// NativeWind 5 는 'react-native' 컴포넌트만 className 을 받는다. 감싸지 않으면 className 이 조용히 무시된다.
export const SafeAreaView = styled(NativeSafeAreaView, { className: 'style' });
