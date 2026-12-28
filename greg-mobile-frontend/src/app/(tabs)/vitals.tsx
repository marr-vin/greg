import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { PART_ICON } from '@/components/icons';
import { RoadScene } from '@/components/RoadScene';
import { PartSheet } from '@/components/PartSheet';
import { StatusBadge, useStatusLook } from '@/components/StatusBadge';
import { Button, Card, Chip, Chips, Empty, Icon, IconTile, Loading, Row, Screen, T, TabHeader } from '@/components/ui';
import { PART_BY_KEY, TIER_LABEL, TIERS_COMPLETE, type Tier } from '@/data/components';
import { hiddenParts, patchVehicle, statusCounts, type PartState } from '@/lib/data';
import { paintHex } from '@/lib/looks';
import { useTheme } from '@/theme/ThemeProvider';
import { NEEDS_ATTENTION, remainingText, STATUS_LABEL, usedShare } from '@/lib/status';
import { useGarage } from '@/state/GarageStore';
import { space, touch } from '@/theme/tokens';

const FEW = 3;
/** A tracked part: how much of its interval is used, in a bar and in words. */
function PartRow({ s, first }: { s: PartState; first: boolean }) {
  const { colors } = useTheme();
  const look = useStatusLook()(s.status), used = usedShare(s, s.interval), left = remainingText(s);
  return <View>{first ? null : <View style={{ height: 1, marginHorizontal: space.lg, backgroundColor: colors.border }} />}
    <Pressable accessibilityRole="button" accessibilityLabel={`${s.part.label}, ${STATUS_LABEL[s.status]}, ${left}`} onPress={() => router.setParams({ part: s.part.key })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 92, paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: pressed ? colors.sunken : 'transparent' })}>
      <IconTile name={PART_ICON[s.part.key]} tint={look.tint} />
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: space.sm }}><T v="strong" style={{ flexShrink: 1 }}>{s.part.label}</T><StatusBadge plain status={s.status} /></View>
        {used === null ? null : <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.rail, overflow: 'hidden' }}><View style={{ height: 8, borderRadius: 4, width: `${Math.round(used * 100)}%`, backgroundColor: look.fill }} /></View>}
        <T v="secondary" tabular>{left}</T>
      </View></Pressable></View>;
}
export default function Vitals() {
  const { phase, vehicle, states, update, retry } = useGarage();
  // The open part lives in the address, so Garage can link straight to it.
  const { part } = useLocalSearchParams<{ part?: string }>();
  const [tier, setTier] = useState<Tier | 'all'>('all');
  const [allBlank, setAllBlank] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const { colors } = useTheme();
  const look = useStatusLook();
  const header = <TabHeader title="Vitals" />;
  if (phase === 'loading') return <Screen tabs header={header}><Loading label="Loading vitals" /></Screen>;
  if (phase === 'error') return <Screen tabs header={header}><Empty icon="database-alert-outline" title="Vitals didn't load" body="Nothing has been deleted. Try reading your data again." action="Try again" onAction={retry} /></Screen>;
  if (!vehicle) return <Screen tabs header={header}><Empty icon="car-wrench" art={<RoadScene height={130} shape="suv" paint={paintHex('blue')} />} title="No vehicle yet" body="Add a vehicle to track its parts." action="Add a vehicle" onAction={() => router.push('/vehicle/new')} /></Screen>;
  const shown = tier === 'all' ? states : states.filter((s) => s.part.tier === tier), hidden = hiddenParts(vehicle);
  const counts = statusCounts(states), tracked = states.length - counts.no_record, blank = shown.filter((s) => s.status === 'no_record');
  const groups: [string, PartState[]][] = [['Needs attention', shown.filter((s) => NEEDS_ATTENTION.includes(s.status))], ['Good', shown.filter((s) => s.status === 'good')], ['Needs an interval', shown.filter((s) => s.status === 'no_interval')]];
  return <Screen tabs header={header}>
    <Card>
      <View style={{ gap: space.xs }}><T v="headline">{tracked ? `${counts.good} of ${tracked} tracked ${tracked === 1 ? 'part is' : 'parts are'} good` : 'No service dates yet'}</T>
        <T tone="textMuted">{!tracked ? 'Pick a part below and add when it was last serviced.' : blank.length ? `Add dates for the other ${blank.length === 1 ? 'part' : `${blank.length} parts`} to get the full picture.` : 'Every part has a service date.'}</T></View>
      {/* One dot per part. The words above and below say the same thing. */}
      <View style={{ flexDirection: 'row', gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{[...states.filter((s) => s.status !== 'no_record'), ...states.filter((s) => s.status === 'no_record')].map((s) => <View key={s.part.key} style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: s.status === 'no_record' || s.status === 'no_interval' ? colors.rail : look(s.status).fill }} />)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.xs }}>{(['overdue', 'due', 'due_soon', 'good', 'no_record', 'no_interval'] as const).filter((s) => counts[s]).map((s) => <View key={s} accessible accessibilityLabel={`${STATUS_LABEL[s]}, ${counts[s]}`} style={{ width: '50%', flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: look(s).fill }} /><T v="label" tabular>{counts[s]}</T><T v="secondary">{STATUS_LABEL[s]}</T></View>)}</View>
    </Card>
    {TIERS_COMPLETE ? <Chips>{(['all', 'critical', 'high', 'routine'] as const).map((t) => <Chip key={t} label={t === 'all' ? 'All' : TIER_LABEL[t]} selected={tier === t} onPress={() => setTier(t)} />)}</Chips> : null}
    {groups.map(([title, group]) => (group.length ? <Card key={title} flush title={title}>{group.map((s, i) => <PartRow key={s.part.key} s={s} first={i === 0} />)}</Card> : null))}
    {blank.length ? <Card flush title="No record yet">
      {(allBlank ? blank : blank.slice(0, FEW)).map((s, i) => <Row key={s.part.key} first={i === 0} title={s.part.label} label={`${s.part.label}, ${STATUS_LABEL.no_record}. Add date`} right={<T v="label" tone="primary">Add date</T>} onPress={() => router.setParams({ part: s.part.key })} />)}
      {blank.length > FEW ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: allBlank }} aria-expanded={allBlank} onPress={() => setAllBlank(!allBlank)} style={{ minHeight: 56, marginHorizontal: space.lg, borderTopWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}><T v="button" tone="primary">{allBlank ? 'Show fewer' : `Show all ${blank.length}`}</T></Pressable> : null}
    </Card> : null}
    {hidden.length ? <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showHidden }} aria-expanded={showHidden} onPress={() => setShowHidden(!showHidden)} style={{ minHeight: touch, flexDirection: 'row', alignItems: 'center' }}>
        <T v="secondary" tone="text" style={{ flex: 1 }}>{hidden.length} hidden for {vehicle.fuel.toLowerCase()} vehicles</T><Icon name={showHidden ? 'chevron-up' : 'chevron-down'} /></Pressable>
      {showHidden ? <Card flush>{hidden.map((p, i) => <Row key={p.key} first={i === 0} title={p.label} right={<Button kind="plain" title="Show" label={`Show ${p.label}`} onPress={() => update((d) => patchVehicle(d, vehicle.id, { restored: [...vehicle.restored, p.key] }))} />} />)}</Card> : null}
    </View> : null}
    {part && PART_BY_KEY[part] ? <PartSheet key={part} vehicle={vehicle} partKey={part} onClose={() => router.setParams({ part: undefined })} /> : null}
  </Screen>;
}
