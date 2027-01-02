import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { formatTime } from '@/lib/tasks';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Chip, Chips, Icon, IconButton, T } from './ui';
const COMMON = [6, 9, 12, 18].map((h) => h * 60);
/** Opens under the field, like DateField. `value` is minutes after midnight. */
export function TimeField({ label, value, onChange }: { label: string; value: number; onChange: (m: number) => void }) {
  const { colors } = useTheme(), [open, setOpen] = useState(false);
  const turn = (by: number) => onChange((value + by + 1440) % 1440);
  const step = (name: string, by: number, text: string) => <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
    <IconButton icon="minus" label={`Earlier by ${name}`} onPress={() => turn(-by)} /><T v="headline" accessibilityRole="text" center tabular style={{ minWidth: 36 }}>{text}</T><IconButton icon="plus" label={`Later by ${name}`} onPress={() => turn(by)} /></View>;
  const [clock, half] = formatTime(value).split(' '), [h, m] = clock.split(':');
  return <View style={{ gap: 6 }}>
    <T v="label">{label}</T>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${formatTime(value)}`} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => { Keyboard.dismiss(); setOpen(!open); }}
      style={{ minHeight: 56, borderRadius: radius.field, borderWidth: 1, borderColor: colors.control, backgroundColor: colors.surface, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center' }}>
      <T style={{ flex: 1 }} tabular>{formatTime(value)}</T><Icon name="clock-outline" size={20} /></Pressable>
    {open ? <View style={{ borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: space.md, gap: space.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>{step('an hour', 60, h)}{step('5 minutes', 5, m)}</View>
      <Chips><Chip label={half === 'am' ? 'Change to pm' : 'Change to am'} onPress={() => turn(720)} />{COMMON.map((c) => <Chip key={c} label={formatTime(c)} selected={c === value} onPress={() => { onChange(c); setOpen(false); }} />)}</Chips>
    </View> : null}
  </View>;
}
