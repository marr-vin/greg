import { View } from 'react-native';
import { STATUS_LABEL, type Status } from '@/lib/status';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { T } from './ui';
/** One place decides what each status looks like. `fill` is for dots and bars, `tint` sits behind words and icons. */
export function useStatusLook() {
  const { colors } = useTheme();
  return (s: Status) => (s === 'overdue' || s === 'act_now' ? { fill: colors.bad, tint: colors.badTint } : s === 'due' || s === 'due_soon' || s === 'check_soon' ? { fill: colors.warn, tint: colors.warnTint }
    : s === 'good' ? { fill: colors.good, tint: colors.goodTint } : { fill: colors.control, tint: colors.sunken });
}
/** Always a word with the dot, so the colour never has to be told apart. */
export function StatusBadge({ status, plain }: { status: Status; plain?: boolean }) {
  const look = useStatusLook()(status);
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.full, backgroundColor: plain ? 'transparent' : look.tint, paddingHorizontal: plain ? 0 : 10, paddingVertical: plain ? 0 : 5 }}>
    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: look.fill }} /><T v="caption" tone="text">{STATUS_LABEL[status]}</T>
  </View>;
}
