import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { addDays, addMonths, daysInMonth, formatDate, MONTHS, parts, toISO, type ISODate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Chip, Chips, ErrorText, Icon, IconButton, T, useProblem } from './ui';

/** Opens under the field, not in a second sheet, so it behaves the same on every platform. */
export function DateField({ label, value, onChange, today, future, error }: { label: string; value: ISODate | null; onChange: (d: ISODate | null) => void; today: ISODate; future?: boolean; error?: string | null }) {
  const { colors } = useTheme();
  const spot = useProblem(error);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(value ?? today);
  const { y, m } = parts(view);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: daysInMonth(y, m) }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const pick = (d: ISODate) => { onChange(d); setOpen(false); };
  // Ten years ahead is plenty, and 1950 is the oldest car GREG takes.
  const first = future ? today : '1950-01-01', last = future ? addMonths(today, 120) : today;
  const blocked = (d: ISODate) => d < first || d > last;
  const move = (n: number) => setView((v) => { const to = addMonths(`${v.slice(0, 7)}-01`, n), low = `${first.slice(0, 7)}-01`; return to < low ? low : to > last ? `${last.slice(0, 7)}-01` : to; });
  return <View ref={spot} collapsable={false} style={{ gap: 6 }}>
    <T v="label">{label}</T>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value ? formatDate(value) : 'not set'}`} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => { Keyboard.dismiss(); setView(value ?? today); setOpen(!open); }}
      style={{ minHeight: 56, borderRadius: radius.field, borderWidth: error ? 2 : 1, borderColor: error ? colors.dangerText : colors.control, backgroundColor: colors.surface, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center' }}>
      <T style={{ flex: 1 }} tone={value ? 'text' : 'textMuted'} tabular>{value ? formatDate(value) : 'Choose a date'}</T><Icon name="calendar-month-outline" size={20} />
    </Pressable>
    {error ? <ErrorText text={error} /> : null}
    {open ? <View style={{ borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: space.sm, gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="chevron-double-left" label="Previous year" onPress={() => move(-12)} style={{ width: 44 }} /><IconButton icon="chevron-left" label="Previous month" onPress={() => move(-1)} style={{ width: 44 }} />
        <T v="strong" center style={{ flex: 1 }}>{MONTHS[m - 1]} {y}</T>
        <IconButton icon="chevron-right" label="Next month" onPress={() => move(1)} style={{ width: 44 }} /><IconButton icon="chevron-double-right" label="Next year" onPress={() => move(12)} style={{ width: 44 }} />
      </View>
      <View style={{ flexDirection: 'row' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <T key={i} v="caption" center style={{ flex: 1 }}>{d}</T>)}</View>
      {Array.from({ length: cells.length / 7 }, (_, w) => <View key={w} style={{ flexDirection: 'row' }}>
        {cells.slice(w * 7, w * 7 + 7).map((d, i) => {
          if (!d) return <View key={i} style={{ flex: 1 }} />;
          const iso = toISO(y, m, d), on = iso === value, off = blocked(iso);
          return <Pressable key={i} disabled={off} accessibilityRole="button" accessibilityLabel={formatDate(iso)} accessibilityState={{ selected: on, disabled: off }} onPress={() => pick(iso)}
            style={{ flex: 1, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.primary : 'transparent', borderWidth: iso === today && !on ? 1 : 0, borderColor: colors.control, opacity: off ? 0.35 : 1 }}>
            <T tabular style={{ color: on ? colors.onPrimary : colors.text }}>{d}</T></Pressable>;
        })}
      </View>)}
      <Chips>
        <Chip label="Today" onPress={() => pick(today)} />
        {future ? <Chip label="In a week" onPress={() => pick(addDays(today, 7))} /> : <><Chip label="A month ago" onPress={() => pick(addMonths(today, -1))} /><Chip label="6 months ago" onPress={() => pick(addMonths(today, -6))} /></>}
        {value ? <Chip label="Clear" onPress={() => { onChange(null); setOpen(false); }} /> : null}
      </Chips>
    </View> : null}
  </View>;
}
