import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { GUIDE_ICON, symptomIcon } from '@/components/icons';
import { Banner, Button, Card, Chip, Chips, Empty, Field, Icon, IconButton, IconTile, Row, Screen, Section, Segments, T, TabHeader, type IconName } from '@/components/ui';
import { ACCIDENT_CHECKLIST, ESSENTIALS, HOTLINES, searchGuides, searchHotlines, searchPlaceKind, SYMPTOMS, type Hotline } from '@/lib/emergency';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export default function Emergency() {
  const { data } = useGarage();
  const { colors } = useTheme();
  const [query, setQuery] = useState(''), [critical, setCritical] = useState(false), [failed, setFailed] = useState<Hotline | null>(null);
  const call = (h: Hotline) => Linking.openURL(`tel:${h.number}`).catch(() => setFailed(h));
  const guides = searchGuides(query, critical), hotlines = searchHotlines(query), place = searchPlaceKind(query), searching = query.trim() !== '';
  const done = (ids: { id: string }[]) => `${ids.filter((x) => data.ticks[x.id]).length} of ${ids.length} done`;
  return <Screen tabs header={<TabHeader title="Emergency" intro="In danger? Call first. The guides can wait." />}>
    <View style={{ gap: 10 }}>
      {HOTLINES.map((h) => <CallButton key={h.number} hotline={h} onPress={() => call(h)} />)}
      <T v="secondary">Ghana emergency numbers. Tapping one opens your phone.</T>
      {failed ? <Banner kind="error" text={`This device can't start a call. Dial ${failed.number} for ${failed.label} from a phone.`} /> : null}
    </View>
    <View style={{ gap: space.md }}>
      <Field hideLabel label="Search the guides" placeholder="What’s wrong? Try smoke or brakes" value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" right={searching ? <IconButton icon="close-circle" label="Clear search" color={colors.textMuted} onPress={() => setQuery('')} style={{ marginRight: -space.md }} /> : undefined} left={<Icon name="magnify" color={colors.text} />} />
      {hotlines.map((h) => <Button key={h.number} kind="danger" icon="phone" title={`Call ${h.label} ${h.number}`} onPress={() => call(h)} />)}
      {place ? <Button kind="secondary" icon="map-marker-radius" title={place === 'fuel' ? 'Find fuel stations nearby' : 'Find mechanics nearby'} onPress={() => router.navigate({ pathname: '/map', params: { kind: place } })} /> : null}
    </View>
    {searching ? null : <>
      <Section title="What do you notice?"><Chips>{SYMPTOMS.map((s) => <Chip key={s.label} icon={symptomIcon(s.guideId)} label={s.label} onPress={() => router.push({ pathname: '/guide/[id]', params: { id: s.guideId, symptom: s.label } })} />)}</Chips></Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        <Tile icon="clipboard-check-outline" title="After an accident" detail={done(ACCIDENT_CHECKLIST)} onPress={() => router.push('/checklist/accident')} />
        <Tile icon="toolbox-outline" title="Keep in your car" detail={done(ESSENTIALS)} onPress={() => router.push('/checklist/essentials')} />
      </View></>}
    <Card flush title={searching ? `Guides (${guides.length})` : 'Guides'} action={<Segments value={critical ? 'critical' : 'all'} onChange={(v) => setCritical(v === 'critical')} options={[{ value: 'all', label: 'All' }, { value: 'critical', label: 'Critical' }]} />}>
      {guides.length ? guides.map((g, i) => <Row key={g.id} first={i === 0} left={<IconTile name={GUIDE_ICON[g.id]} />} title={g.title} right={<Icon name="chevron-right" />} onPress={() => router.push({ pathname: '/guide/[id]', params: { id: g.id } })} />)
        : <View style={{ paddingHorizontal: space.lg }}><Empty icon="book-search-outline" title="No guide matches that" body={critical ? 'Try All, or a simpler word such as smoke or brakes.' : 'Try a simpler word, such as smoke or brakes.'} /></View>}
    </Card>
  </Screen>;
}
function CallButton({ hotline, onPress }: { hotline: Hotline; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Call ${hotline.label}, ${hotline.number.split('').join(' ')}`} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76, paddingHorizontal: 16, borderRadius: radius.card, borderWidth: 1, borderColor: colors.badLine, backgroundColor: colors.badTint, opacity: pressed ? 0.6 : 1 })}>
    <IconTile name="phone" size={48} tint={colors.bad} color="#FFFFFF" /><T v="section" style={{ flex: 1 }}>{hotline.label}</T><T v="title" accessible={false} accessibilityRole="none">{hotline.number}</T>
  </Pressable>;
}
function Tile({ icon, title, detail, onPress }: { icon: IconName; title: string; detail: string; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${detail}`} onPress={onPress} style={({ pressed }) => ({ flexGrow: 1, flexBasis: 140, gap: space.sm, padding: 16, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.sunken : colors.surface })}>
    <Icon name={icon} size={26} color={colors.text} /><View><T v="strong">{title}</T><T v="secondary">{detail}</T></View></Pressable>;
}
