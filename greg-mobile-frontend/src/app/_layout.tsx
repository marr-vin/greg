import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { syncReminders } from '@/lib/notifications';
import { planReminders } from '@/lib/reminders';
import { AuthProvider } from '@/state/AuthContext';
import { GarageProvider, useGarage } from '@/state/GarageStore';
import { GregThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Reminders() {
  const { phase, data, today } = useGarage();
  useEffect(() => {
    if (phase !== 'ready' || !data.prefs.reminders) return;
    const timer = setTimeout(() => { void syncReminders(planReminders(data, today)); }, 800);
    return () => clearTimeout(timer);
  }, [phase, data, today]);
  return null;
}
function Navigation() {
  const { colors, scheme, reduceMotion } = useTheme();
  return <>
    <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas }, animation: reduceMotion ? 'none' : 'default' }} />
  </>;
}
function Themed() {
  const { data } = useGarage();
  return <GregThemeProvider preference={data.prefs.theme}><Reminders /><Navigation /></GregThemeProvider>;
}
export default function RootLayout() {
  const [loaded, failed] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold });
  const ready = loaded || !!failed;
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;
  return <SafeAreaProvider><AuthProvider><GarageProvider><Themed /></GarageProvider></AuthProvider></SafeAreaProvider>;
}
