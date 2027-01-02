import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { PartSheet } from '@/components/PartSheet';
import { RoadScene } from '@/components/RoadScene';
import { useStatusLook } from '@/components/StatusBadge';
import { Button, Card, Empty, Icon, IconTile, Loading, Row, Screen, T, TabHeader } from '@/components/ui';
import { PART_BY_KEY } from '@/data/components';
import { categoryStates, tally, type CategoryState } from '@/lib/categories';
import { hiddenParts, patchVehicle, type PartState } from '@/lib/data';
import { paintHex } from '@/lib/looks';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space, touch } from '@/theme/tokens';
import { push } from '@/lib/nav';

const Dot = ({ color, size = 10 }: { color: string; size?: number }) => <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
/** How the car is doing overall, before any single part. */
function Overall({ states }: { states: PartState[] }) {
  const { colors } = useTheme();
  const { urgent, overdue, dueSoon, upToDate, tracked } = tally(states), late = states.filter((s) => s.status === 'overdue' || s.status === 'act_now');
  const lateText = late.length === 1 ? `${late[0].part.label} ${urgent ? 'needs attention now' : 'is overdue'}` : `${late.length} parts ${urgent ? 'need attention now' : 'are overdue'}`;
  const total = (n: number, label: string, color: string) => <View accessible accessibilityLabel={`${label}, ${n}`} style={{ flex: 1 }}>
    <T v="figure" tabular style={{ color: colors.onHero, fontSize: 52, lineHeight: 58 }}>{n}</T><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}><Dot color={color} /><T v="strong" style={{ color: colors.heroMuted, flexShrink: 1 }}>{label}</T></View></View>;
  const strip = { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 54, paddingHorizontal: 22, paddingVertical: space.sm } as const;
  return <View style={{ borderRadius: radius.hero, backgroundColor: colors.hero, overflow: 'hidden' }}>
    <View style={{ flexDirection: 'row', gap: space.md, paddingHorizontal: 22, paddingVertical: 16 }}>{total(upToDate, 'Up to date', colors.accent)}{total(dueSoon, 'Due soon', colors.warn)}</View>
    {urgent || overdue ? <Pressable accessibilityRole="button" onPress={() => (late.length === 1 ? router.setParams({ part: late[0].part.key }) : push('/category/overdue'))} style={({ pressed }) => [strip, { backgroundColor: pressed ? '#FFFFFF33' : '#FFFFFF1F' }]}>
      <Dot color="#FF8A84" /><T v="button" style={{ color: colors.onHero, flex: 1 }}>{lateText}</T><Icon name="chevron-right" color={colors.onHero} /></Pressable>
      : !tracked ? <View style={[strip, { backgroundColor: '#FFFFFF1F' }]}><T v="secondary" style={{ color: colors.onHero, flex: 1 }}>No service dates yet. Open a category to add one.</T></View> : null}
  </View>;
}
function CategoryRow({ c }: { c: CategoryState }) {
  const { colors } = useTheme();
  const look = useStatusLook(), flag = c.urgent ? `${c.urgent} to act on` : c.overdue ? `${c.overdue} overdue` : c.dueSoon ? `${c.dueSoon} due soon` : null;
  return <Pressable accessibilityRole="button" accessibilityLabel={[c.name, flag ?? c.summary].join(', ')} onPress={() => push({ pathname: '/category/[id]', params: { id: c.id } })}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 66, paddingVertical: space.sm, borderBottomWidth: 1, borderColor: colors.border, opacity: pressed ? 0.6 : 1 })}>
    <IconTile name={c.icon} />
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 130 }}><T v="strong">{c.name}</T><T v="secondary" style={{ fontSize: 14, lineHeight: 20 }}>{c.summary}</T></View>
      {flag ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot size={8} color={look(c.urgent || c.overdue ? 'overdue' : 'due_soon').fill} /><T v="caption" tone="text">{flag}</T></View> : null}
    </View>
    <Icon name="chevron-right" />
  </Pressable>;
}
export default function Vitals() {
  const { phase, vehicle, states, update, retry } = useGarage();
  // The open part lives in the address, so Garage can link straight to it.
  const { part } = useLocalSearchParams<{ part?: string }>();
  const [showHidden, setShowHidden] = useState(false);
  const header = <TabHeader title="Vitals" />;
  if (phase === 'loading') return <Screen tabs header={header}><Loading label="Loading vitals" /></Screen>;
  if (phase === 'error') return <Screen tabs header={header}><Empty icon="database-alert-outline" title="Vitals didn't load" body="Nothing has been deleted. Try reading your data again." action="Try again" onAction={retry} /></Screen>;
  if (!vehicle) return <Screen tabs header={header}><Empty icon="car-wrench" art={<RoadScene height={130} shape="suv" paint={paintHex('blue')} />} title="No vehicle yet" body="Add a vehicle to track its parts." action="Add a vehicle" onAction={() => push('/vehicle/new')} /></Screen>;
  const hidden = hiddenParts(vehicle);
  return <Screen tabs header={header}>
    <Overall states={states} />
    <View><T v="section" style={{ marginBottom: space.xs }}>Maintenance categories</T>{categoryStates(states).map((c) => <CategoryRow key={c.id} c={c} />)}</View>
    {hidden.length ? <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showHidden }} aria-expanded={showHidden} onPress={() => setShowHidden(!showHidden)} style={{ minHeight: touch, flexDirection: 'row', alignItems: 'center' }}>
        <T v="secondary" tone="text" style={{ flex: 1 }}>{hidden.length} hidden for {vehicle.fuel.toLowerCase()} vehicles</T><Icon name={showHidden ? 'chevron-up' : 'chevron-down'} /></Pressable>
      {showHidden ? <Card flush>{hidden.map((p, i) => <Row key={p.key} first={i === 0} title={p.label} right={<Button kind="plain" title="Show" label={`Show ${p.label}`} onPress={() => update((d) => patchVehicle(d, vehicle.id, { restored: [...vehicle.restored, p.key] }))} />} />)}</Card> : null}
    </View> : null}
    <T v="secondary">Service dates are general guidance. Your owner&apos;s manual and your mechanic come first.</T>
    {part && PART_BY_KEY[part] ? <PartSheet key={part} vehicle={vehicle} partKey={part} onClose={() => router.setParams({ part: undefined })} /> : null}
  </Screen>;
}
