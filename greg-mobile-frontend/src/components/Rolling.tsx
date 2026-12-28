import { useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { font, space } from '@/theme/tokens';
import { T } from './ui';
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
type Look = { size: number; color: string };
const text = ({ size, color }: Look) => ({ height: size * 1.12, lineHeight: size * 1.12, fontFamily: font.bold, fontSize: size, color, textAlign: 'center', fontVariant: ['tabular-nums'] }) as const;
function Reel({ digit, order, look }: { digit: number; order: number; look: Look }) {
  const { reduceMotion } = useTheme();
  const width = look.size * 0.58, height = look.size * 1.12, wide = look.size * 0.8;
  const [y] = useState(() => new Animated.Value(reduceMotion ? digit : 0));
  useEffect(() => {
    if (reduceMotion) { y.setValue(digit); return; }
    const run = Animated.timing(y, { toValue: digit, duration: 700 + order * 110, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [digit, order, reduceMotion, y]);
  return <View style={{ width, height, overflow: 'hidden' }}>
    <Animated.View style={{ width: wide, marginLeft: (width - wide) / 2, transform: [{ translateY: y.interpolate({ inputRange: [0, 9], outputRange: [0, -9 * height] }) }] }}>
      {DIGITS.map((d) => <Text key={d} allowFontScaling={false} style={text(look)}>{d}</Text>)}
    </Animated.View>
  </View>;
}
/** A number whose digits roll to their new value. `room` is the width it may use; long readings get smaller to fit. */
export function Rolling({ value, unit, label, size = 52, room, color, unitColor }: { value: string; unit: string; label: string; size?: number; room?: number; color?: string; unitColor?: string }) {
  const { colors } = useTheme();
  const chars = [...value], share = chars.reduce((n, c) => n + (/\d/.test(c) ? 0.58 : 0.27), 0);
  const fit = room ? Math.min(size, Math.floor((room - 36) / share)) : size;
  const look = { size: fit, color: color ?? colors.text };
  return <View accessible accessibilityLabel={`${label}, ${value} ${unit}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: space.sm }}>
    <View style={{ flexDirection: 'row', marginLeft: -fit * 0.03 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {chars.map((ch, i) => { const place = chars.length - i; // counted from the right, so a reel keeps its place when the number gets longer
        return /\d/.test(ch) ? <Reel key={place} digit={Number(ch)} order={i} look={look} />
          : <Text key={place} allowFontScaling={false} style={[text(look), { width: fit * 0.31, marginHorizontal: -fit * 0.02 }]}>{ch}</Text>; })}
    </View>
    <T v="bar" maxFontSizeMultiplier={1.2} style={{ color: unitColor ?? colors.textMuted, marginBottom: fit * 0.08 }}>{unit}</T>
  </View>;
}
