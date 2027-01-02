import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { useFonts } from 'expo-font';
import { router, Stack, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onReminderTap, syncReminders } from '@/lib/notifications';
import { allReminders } from '@/lib/reminders';
import { AuthProvider } from '@/state/AuthContext';
import { GarageProvider, useGarage } from '@/state/GarageStore';
import { SyncProvider } from '@/state/SyncProvider';
import { GregThemeProvider, useTheme } from '@/theme/ThemeProvider';

export { Crash as ErrorBoundary } from '@/components/Crash';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Reminders() {
  const { phase, data, today } = useGarage();
  const used = useRef(false);
  useEffect(() => {
    if (phase !== 'ready') return;
    // Skipped until reminders are in use. After that it also runs to clear the last one.
    const wanted = data.prefs.reminders || data.trips.length > 0 || data.tasks.some((t) => t.due);
    if (!wanted && !used.current) return;
    used.current = wanted;
    const timer = setTimeout(() => { void syncReminders(allReminders(data, today)); }, 250);
    return () => clearTimeout(timer);
  }, [phase, data, today]);
  // Tapping a reminder opens the page it is about.
  const open = phase === 'ready' && data.prefs.onboarded && data.vehicles.length > 0;
  useEffect(() => (open ? onReminderTap((page) => router.navigate(page as Href)) : undefined), [open]);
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
  return <SafeAreaProvider><AuthProvider><GarageProvider><SyncProvider><Themed /></SyncProvider></GarageProvider></AuthProvider></SafeAreaProvider>;
}
