import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { T } from './ui';
const ARC = 'M22 146 A118 118 0 0 1 258 146', LENGTH = Math.PI * 118;
const Sweep = Animated.createAnimatedComponent(Path);
/** How much of a part's service interval is used. The number and words inside say the same thing. */
export function Gauge({ used, color, value, unit }: { used: number; color: string; value: string; unit: string }) {
  const { colors, reduceMotion } = useTheme();
  const share = Math.min(1, Math.max(0, used));
  const [v] = useState(() => new Animated.Value(reduceMotion ? share : 0));
  useEffect(() => {
    if (reduceMotion) { v.setValue(share); return; }
    const run = Animated.timing(v, { toValue: share, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [v, share, reduceMotion]);
  return <View accessible accessibilityLabel={`${value} ${unit}`} style={{ width: 280, maxWidth: '100%', aspectRatio: 280 / 160 }}>
    <Svg width="100%" height="100%" viewBox="0 0 280 160"><Path d={ARC} fill="none" stroke={colors.rail} strokeWidth={16} strokeLinecap="round" />
      {share > 0 ? <Sweep d={ARC} fill="none" stroke={color} strokeWidth={16} strokeLinecap="round" strokeDasharray={[LENGTH, LENGTH]} strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [LENGTH, 0] })} /> : null}</Svg>
    <View style={{ position: 'absolute', left: 36, right: 36, bottom: 0, alignItems: 'center' }}>
      <T v="readout" tabular numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={value.length > 7 ? { fontSize: 32, lineHeight: 44, letterSpacing: -1 } : value.length > 5 ? { fontSize: 46, lineHeight: 54, letterSpacing: -1.8 } : null}>{value}</T><T v="strong" tone="textMuted" maxFontSizeMultiplier={1.3}>{unit}</T></View>
  </View>;
}
