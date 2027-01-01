import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoadScene } from '@/components/RoadScene';
import { Button, T } from '@/components/ui';
import { paintHex } from '@/lib/looks';
import { useAuth } from '@/state/AuthContext';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/**
 * First launch: a car pulls in, then the words rise. The buttons work from the first frame,
 * so nobody waits for it. The new logo's own animation can go above the title.
 */
export default function Welcome() {
  const { setPrefs } = useGarage();
  const auth = useAuth();
  const { colors, reduceMotion } = useTheme();
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [v] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) { v.setValue(1); return; }
    const run = Animated.timing(v, { toValue: 1, duration: 650, delay: 750, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [v, reduceMotion]);
  const skip = () => { setPrefs({ onboarded: true }); router.replace('/'); };
  const rise = (from: number, to: number) => ({ opacity: v.interpolate({ inputRange: [from, to], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: v.interpolate({ inputRange: [from, to], outputRange: [18, 0], extrapolate: 'clamp' }) }] });
  return <View style={{ flex: 1, backgroundColor: colors.canvas }}>
    <RoadScene height={Math.round(height * 0.48) + insets.top} shape="sedan" paint={paintHex('silver')} carWidth={Math.min(330, width * 0.7)} style={{ borderBottomLeftRadius: 40, borderBottomRightRadius: 40 }} />
    <T v="headline" style={{ position: 'absolute', left: space.xl, top: insets.top + space.md }}>GREG</T>
    <SafeAreaView edges={['bottom']} style={{ flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: space.xl }}>
      <Animated.ScrollView contentContainerStyle={{ paddingVertical: space.xl, gap: space.md }}>
        <Animated.View style={rise(0, 0.7)}><T v="display" accessibilityLabel="Car care, made simple">{'Car care,\nmade simple'}</T></Animated.View>
        <Animated.View style={rise(0.3, 1)}><T tone="textMuted" style={{ fontSize: 17, lineHeight: 26 }}>GREG tells you what your car needs and when, helps you plan fuel, and guides you in an emergency.</T></Animated.View>
      </Animated.ScrollView>
      <View style={{ gap: space.sm, paddingTop: space.sm, paddingBottom: space.lg }}>
        {auth.available ? <><Button title="Create an account" onPress={() => router.push('/signup')} /><Button kind="secondary" title="Log in" onPress={() => router.push('/login')} /><Button kind="plain" title="Continue without an account" onPress={skip} /></> : <Button title="Get started" onPress={skip} />}
      </View>
    </SafeAreaView>
  </View>;
}
