import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Pressable, Text, useColorScheme, View } from 'react-native';
import { palette, space } from '@/theme/tokens';
/** Shown when a screen breaks. It uses nothing else from the app, because anything else could be what broke. */
export function Crash({ retry }: ErrorBoundaryProps) {
  const c = palette[useColorScheme() === 'dark' ? 'dark' : 'light'];
  useEffect(() => { SplashScreen.hideAsync().catch(() => {}); }, []);
  return <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg, backgroundColor: c.canvas }}>
    <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: '800', color: c.text }}>Something went wrong</Text>
    <Text style={{ fontSize: 17, lineHeight: 26, color: c.textMuted }}>Your garage is still saved. Try again, and if this keeps happening, close GREG and open it again.</Text>
    <Text style={{ fontSize: 17, lineHeight: 26, color: c.textMuted }}>In an emergency, call 191 for the police, 192 for fire or 193 for an ambulance.</Text>
    <Pressable accessibilityRole="button" onPress={() => void retry()} style={({ pressed }) => ({ minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary, opacity: pressed ? 0.7 : 1 })}><Text style={{ fontSize: 17, fontWeight: '700', color: c.onPrimary }}>Try again</Text></Pressable>
  </View>;
}
