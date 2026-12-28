import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
/** Springs a little each time `when` turns true. Does nothing on first draw or with reduced motion. */
export function Pop({ when, children, style }: { when: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useTheme();
  const [s] = useState(() => new Animated.Value(1));
  const before = useRef(when);
  useEffect(() => {
    const turned = when && !before.current;
    before.current = when;
    if (!turned || reduceMotion) return;
    s.setValue(0.6);
    const run = Animated.spring(s, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true });
    run.start();
    return () => { run.stop(); s.setValue(1); };
  }, [when, reduceMotion, s]);
  return <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>;
}
/** Grows into place once, for a result the person just asked for. */
export function Arrive({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useTheme();
  const [v] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const run = Animated.spring(v, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [v, reduceMotion]);
  return <Animated.View style={[style, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }]}>{children}</Animated.View>;
}
/** The small dip of a button under a finger. */
export function usePress() {
  const { reduceMotion } = useTheme();
  const [scale] = useState(() => new Animated.Value(1));
  const to = (n: number) => { if (!reduceMotion) Animated.spring(scale, { toValue: n, friction: 6, tension: 250, useNativeDriver: true }).start(); };
  return { scale, onPressIn: () => to(0.965), onPressOut: () => to(1) };
}
