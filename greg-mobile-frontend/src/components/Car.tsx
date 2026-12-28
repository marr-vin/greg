import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Shape } from '@/lib/looks';

type Art = { body: string; glass: string; lines: string };
/** Side views, 320 by 100, facing right. Every shape has its wheels in the same place. */
const ART: Record<Shape, Art> = {
  sedan: {
    body: 'M12 72 C10 60 16 53 38 49 L76 43 C102 25 128 18 160 18 C194 18 216 28 240 44 C268 47 292 51 303 58 C310 63 310 72 304 78 L18 78 C14 78 12 76 12 72 Z',
    glass: 'M90 43 C110 29 132 24 158 24 L158 43 Z M165 24 C190 25 208 32 226 44 L165 43 Z',
    lines: 'M161 24 L162 76 M92 44 C88 56 94 64 98 70 M226 45 L222 76',
  },
  suv: {
    body: 'M12 72 L14 44 C16 36 24 33 32 31 L46 14 C50 10 56 9 64 9 L176 9 C196 9 208 16 220 27 L238 42 C268 45 292 49 303 57 C310 63 310 72 304 78 L18 78 C14 78 12 76 12 72 Z',
    glass: 'M50 34 L62 17 L98 16 L98 36 Z M105 16 L160 16 L160 38 L105 36 Z M167 16 L178 16 C194 17 204 24 222 41 L167 38 Z',
    lines: 'M163 16 L164 76 M101 16 L102 60 M222 42 L220 76',
  },
  pickup: {
    body: 'M10 72 L10 45 C10 42 12 40 15 40 L126 40 L134 15 C136 10 140 9 148 9 L186 9 C206 9 216 17 226 28 L240 42 C268 45 292 49 303 57 C310 63 310 72 304 78 L18 78 C13 78 10 76 10 72 Z',
    glass: 'M136 38 L143 17 L170 16 L170 38 Z M177 16 L188 16 C204 17 212 26 224 40 L177 38 Z',
    lines: 'M173 16 L174 76 M128 40 L128 76 M224 42 L221 76 M14 48 L126 48',
  },
  van: {
    body: 'M12 72 L12 16 C12 8 18 5 28 5 L206 5 C226 5 238 14 250 28 L264 44 C284 47 298 51 304 58 C310 63 310 72 304 78 L18 78 C14 78 12 76 12 72 Z',
    glass: 'M22 13 L86 13 L86 37 L22 37 Z M93 13 L158 13 L158 37 L93 37 Z M165 13 L208 13 C224 14 234 24 246 42 L165 38 Z',
    lines: 'M161 13 L162 76 M89 13 L90 60 M246 43 L242 76',
  },
};
export const CAR_RATIO = 100 / 320;
const R = 19.5, WHEELS = [70, 250], AXLE = 75;
function Wheel({ size, turn }: { size: number; turn: Animated.AnimatedInterpolation<string> | null }) {
  const d = size * R * 2;
  return <Animated.View style={{ width: d, height: d, transform: turn ? [{ rotate: turn }] : [] }}>
    <Svg width={d} height={d} viewBox="-19.5 -19.5 39 39"><Circle r={19.5} fill="#05090F" /><Circle r={13} fill="#A9B4BF" />
      <Path d="M0 -13 L0 13 M-13 0 L13 0 M-9 -9 L9 9 M9 -9 L-9 9" stroke="#202D3D" strokeWidth={2.6} /><Circle r={3.5} fill="#F5F7F8" /></Svg>
  </Animated.View>;
}
/** A drawn car. `travel` is the distance moved in points; the wheels turn to match it. */
export function Car({ shape, paint, width, travel, lights, id = 'car' }: { shape: Shape; paint: string; width: number; travel?: Animated.Value; lights?: boolean; id?: string }) {
  const a = ART[shape], k = width / 320, beam = 97 * k;
  const round = 2 * Math.PI * R * k;
  const turn = travel ? travel.interpolate({ inputRange: [0, round], outputRange: ['0deg', '360deg'], extrapolate: 'extend' }) : null;
  return <View style={{ width, height: 100 * k }} pointerEvents="none">
    {lights ? <Svg width={beam} height={44 * k} viewBox="0 0 97 44" style={{ position: 'absolute', left: 303 * k, top: 46 * k }}>
      <Defs><LinearGradient id={`${id}-beam`} x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#F5F7F8" stopOpacity={0.5} /><Stop offset="1" stopColor="#F5F7F8" stopOpacity={0} /></LinearGradient></Defs>
      <Path d="M0 10 L97 0 L97 44 L0 20 Z" fill={`url(#${id}-beam)`} /></Svg> : null}
    <Svg width={width} height={100 * k} viewBox="0 0 320 100">
      <Defs>
        <LinearGradient id={`${id}-gloss`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} /><Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0} /><Stop offset="1" stopColor="#05090F" stopOpacity={0.55} /></LinearGradient>
        <LinearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#5D7086" /><Stop offset="1" stopColor="#131E2B" /></LinearGradient>
      </Defs>
      <Ellipse cx={160} cy={92} rx={146} ry={4.5} fill="#05090F" opacity={0.35} />
      <Path d={a.body} fill={paint} /><Path d={a.body} fill={`url(#${id}-gloss)`} /><Path d={a.glass} fill={`url(#${id}-glass)`} />
      <Path d={a.lines} fill="none" stroke="#05090F" strokeOpacity={0.45} strokeWidth={1.2} /><Path d="M22 62 C100 56 210 56 298 62" fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1.2} />
      <Path d="M284 55 L301 58 L303 63 L288 61 Z" fill="#F5F7F8" /><Path d="M14 56 L25 54 L25 60 L13 62 Z" fill="#E05252" />
    </Svg>
    {WHEELS.map((x) => <View key={x} style={{ position: 'absolute', left: (x - R) * k, top: (AXLE - R) * k }}><Wheel size={k} turn={turn} /></View>)}
  </View>;
}
/** Runs once from `from` to `to`; later changes of `to` glide from wherever the car is. */
export function useDrive(from: number, to: number, still: boolean, duration = 1300) {
  const [x] = useState(() => new Animated.Value(still ? to : from));
  useEffect(() => {
    if (still) { x.setValue(to); return; }
    const run = Animated.timing(x, { toValue: to, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [x, to, still, duration]);
  return x;
}
