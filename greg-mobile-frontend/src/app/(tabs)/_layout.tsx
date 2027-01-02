import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Icon, T, type IconName } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { type } from '@/theme/tokens';
const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Garage', icon: 'garage-variant' }, { name: 'vitals', title: 'Vitals', icon: 'car-wrench' },
  { name: 'map', title: 'Map', icon: 'map-marker-radius' }, { name: 'emergency', title: 'Emergency', icon: 'alarm-light' },
  { name: 'profile', title: 'Profile', icon: 'account-circle' },
];
export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets(), { width, fontScale } = useWindowDimensions();
  // Fuel opens from Garage and has no tab of its own, so Garage stays marked while it is open.
  const inFuel = usePathname() === '/fuel';
  const cell = Math.min(76, Math.floor(width / TABS.length));
  // "Emergency" has to fit a fifth of the screen, so tab labels stop growing at 115%.
  const labels = type.caption.lineHeight * Math.min(fontScale, 1.15);
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.text, tabBarInactiveTintColor: colors.textMuted, tabBarLabelPosition: 'below-icon', tabBarItemStyle: { paddingHorizontal: 0 }, tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 54 + labels + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6 } }}>
    {TABS.map((t) => <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title, tabBarLabel: ({ focused: here }) => { const focused = here || (inFuel && t.name === 'index'); return <T v="caption" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ color: focused ? colors.text : colors.textMuted, fontFamily: focused ? type.section.fontFamily : type.caption.fontFamily, fontSize: width < 350 ? 11 : 12, letterSpacing: -0.2, width: cell, maxWidth: cell, textAlign: 'center' }}>{t.title}</T>; }, tabBarIcon: ({ focused: here }) => { const focused = here || (inFuel && t.name === 'index'); return <View style={{ alignItems: 'center' }}>{focused ? <View style={{ position: 'absolute', top: -7, width: 32, height: 4, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: colors.accent }} /> : null}<Icon name={t.icon} color={focused ? colors.primary : t.name === 'emergency' ? colors.bad : colors.textMuted} /></View>; } }} />)}
    <Tabs.Screen name="fuel" options={{ title: 'Fuel', href: null }} />
  </Tabs>;
}
