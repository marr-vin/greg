import { useState } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Shape } from '@/lib/looks';
import { useTheme } from '@/theme/ThemeProvider';
import { scene } from '@/theme/tokens';
import { Car, CAR_RATIO, useDrive } from './Car';

type Props = { shape: Shape; paint: string; carWidth?: number };
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

/** Hills and a road. The car drives in once and stops in the middle. */
export function RoadScene({ height, style, ...car }: Props & { height: number; style?: StyleProp<ViewStyle> }) {
  const { scheme } = useTheme();
  const [w, setW] = useState(0);
  return <View style={[{ height, backgroundColor: scene[scheme].sky, overflow: 'hidden' }, style]} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} {...hidden}>
    {w ? <Hills w={w} h={height} {...car} /> : null}
  </View>;
}
function Hills({ w, h, shape, paint, carWidth = 170 }: Props & { w: number; h: number }) {
  const { scheme } = useTheme();
  const c = scene[scheme], x = (n: number) => (n / 390) * w, y = (n: number) => (n / 430) * h;
  const p = (s: string) => s.replace(/(-?\d+) (-?\d+)/g, (_, a, b) => `${x(+a).toFixed(1)} ${y(+b).toFixed(1)}`);
  const ground = h * 0.88;
  return <>
    <Svg width={w} height={h} style={{ position: 'absolute' }}>
      <Circle cx={w * 0.733} cy={h * 0.442} r={Math.min(58, h * 0.135)} fill={c.sun} />
      <Path d={p('M0 262 C60 216 118 214 176 246 C236 204 316 200 390 246 L390 430 L0 430 Z')} fill={c.hillFar} />
      <Path d={p('M0 300 C92 262 188 276 262 290 C312 298 356 290 390 280 L390 430 L0 430 Z')} fill={c.hillNear} />
      <Path d={p('M0 356 C120 338 270 338 390 356 L390 430 L0 430 Z')} fill={c.road} />
      <Path d={p('M18 400 L70 398 M112 396 L164 395 M208 395 L260 396 M304 398 L356 400')} stroke={c.line} strokeOpacity={0.8} strokeWidth={h > 240 ? 4 : 2.5} strokeLinecap="round" />
    </Svg>
    <DriveIn {...{ w, shape, paint, carWidth }} top={ground - carWidth * CAR_RATIO * 0.95} />
  </>;
}
/** A car that rolls in from the left. Place it inside something that hides what runs over its edges. */
export function DriveIn({ w, top, shape, paint, carWidth }: { w: number; top: number; shape: Shape; paint: string; carWidth: number }) {
  const { scheme, reduceMotion } = useTheme();
  const x = useDrive(-carWidth - 30, (w - carWidth) / 2, reduceMotion);
  return <Animated.View {...hidden} pointerEvents="none" style={{ position: 'absolute', left: 0, top, transform: [{ translateX: x }] }}>
    <Car shape={shape} paint={paint} width={carWidth} travel={x} lights={scheme === 'dark'} id={`scene-${shape}`} /></Animated.View>;
}
