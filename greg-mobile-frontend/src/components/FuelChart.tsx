import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { formatDate } from '@/lib/dates';
import type { FuelLog } from '@/lib/fuel';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Card, T } from './ui';
const H = 100, SHOWN = 6;
const short = (d: string) => formatDate(d).replace(/ \d{4}$/, '');
/** Litres per 100 km for each fill-up, from zero. The list under it holds the same fill-ups. */
export function FuelChart({ logs, average }: { logs: FuelLog[]; average: number }) {
  const { colors } = useTheme();
  const bars = logs.slice(0, SHOWN).reverse().map((l) => ({ id: l.id, date: l.date, use: (l.litres / l.distance) * 100 }));
  const [picked, setPicked] = useState<string | null>(null);
  const on = bars.find((b) => b.id === picked) ?? bars[bars.length - 1];
  const top = Math.max(...bars.map((b) => b.use));
  return <Card>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.sm }}>
      <View><T v="secondary">Your average</T><View accessible accessibilityLabel={`Your average, ${average.toFixed(1)} litres per 100 kilometres`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><T v="figure" tabular>{average.toFixed(1)}</T><T v="strong" tone="textMuted">L/100 km</T></View></View>
      <View style={{ borderRadius: radius.full, backgroundColor: colors.sunken, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 6 }}><T v="caption" tone="text" tabular accessibilityLiveRegion="polite">{short(on.date)}: {on.use.toFixed(1)} L/100 km</T></View>
    </View>
    <View style={{ flexDirection: 'row' }}>
      {bars.map((b) => <Pressable key={b.id} accessibilityRole="button" accessibilityLabel={`${formatDate(b.date)}, ${b.use.toFixed(1)} litres per 100 kilometres`} accessibilityState={{ selected: b.id === on.id }} onPress={() => setPicked(b.id)} style={{ flex: 1, height: H + 28, alignItems: 'center', justifyContent: 'flex-end', gap: space.sm }}>
        <View style={{ width: 22, height: Math.max(22, (b.use / top) * H), borderRadius: 11, backgroundColor: b.id === on.id ? colors.primary : colors.bar }} />
        <T v="caption" numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: 12 }}>{short(b.date)}</T></Pressable>)}
    </View>
  </Card>;
}
