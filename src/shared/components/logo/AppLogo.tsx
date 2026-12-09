import Svg, { Circle, Path } from 'react-native-svg';

import { useColorScheme } from 'nativewind';

/** 앱 아이콘과 같은 그림(assets/brand/glyph.svg). 선 색만 테마를 따른다. */
export default function AppLogo({ size = 150 }: Readonly<{ size?: number }>) {
  // hooks
  const { colorScheme } = useColorScheme();

  const line = colorScheme === 'dark' ? '#ffffff' : '#1b1b1b';

  return (
    <Svg width={size} height={size} viewBox="14 14 72 72" accessible={false}>
      <Path
        d="M23 38V29a6 6 0 0 1 6-6h9M62 23h9a6 6 0 0 1 6 6v9M38 77H29a6 6 0 0 1-6-6v-9M41 40v4M59 40v4M41 54c5.5 4.5 12.5 4.5 18 0"
        fill="none"
        stroke={line}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={70} cy={70} r={12} fill="#64af4c" />
      <Path
        d="M64.5 70.5l3.5 3.5 7.5-8"
        fill="none"
        stroke="#ffffff"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
