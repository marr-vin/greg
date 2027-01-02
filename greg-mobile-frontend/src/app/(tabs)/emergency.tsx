import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { GUIDE_ICON } from '@/components/icons';
import { Banner, Button, Card, Empty, Field, Icon, IconButton, IconTile, Row, Screen, T, TabHeader, type IconName } from '@/components/ui';
import { EMERGENCY_GROUPS } from '@/data/groups';
import { HOTLINES, searchGuides, searchHotlines, searchPlaceKind, searchSymptoms, type Hotline } from '@/lib/emergency';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { push } from '@/lib/nav';

const openGuide = (id: string, symptom?: string) => push({ pathname: '/guide/[id]', params: symptom ? { id, symptom } : { id } });
export default function Emergency() {
  const { colors } = useTheme();
  const [query, setQuery] = useState(''), [failed, setFailed] = useState<Hotline | null>(null);
  const call = (h: Hotline) => Linking.openURL(`tel:${h.number}`).catch(() => setFailed(h));
  const searching = query.trim() !== '';
  return <Screen tabs header={<TabHeader title="Emergency" />}>
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>{HOTLINES.map((h) => <CallCard key={h.number} hotline={h} onPress={() => call(h)} />)}</View>
      {failed ? <Banner kind="error" text={`This device can't start a call. Dial ${failed.number} for ${failed.label} from a phone.`} /> : null}
    </View>
    <View style={{ gap: 14 }}>
      <T v="headline">What happened?</T>
      <Field hideLabel label="Search an emergency" placeholder="Search an emergency" value={query} maxLength={60} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" right={searching ? <IconButton icon="close-circle" label="Clear search" color={colors.textMuted} onPress={() => setQuery('')} style={{ marginRight: -space.md }} /> : undefined} left={<Icon name="magnify" color={colors.text} />} />
      {searching ? <Results query={query} onCall={call} /> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {EMERGENCY_GROUPS.map((g) => <Shortcut key={g.id} icon={g.icon} name={g.name} color={g.urgent ? colors.bad : colors.primary} onPress={() => (g.guides.length === 1 ? openGuide(g.guides[0]) : push({ pathname: '/emergencies/[id]', params: { id: g.id } }))} />)}
        <Shortcut quiet icon="format-list-bulleted" name="All emergencies" color={colors.primary} onPress={() => push('/emergencies/all')} />
      </View>}
    </View>
  </Screen>;
}
function Results({ query, onCall }: { query: string; onCall: (h: Hotline) => void }) {
  const hotlines = searchHotlines(query), place = searchPlaceKind(query), guides = searchGuides(query), symptoms = searchSymptoms(query);
  return <>
    {hotlines.map((h) => <Button key={h.number} kind="danger" icon="phone" title={`Call ${h.label} ${h.number}`} onPress={() => onCall(h)} />)}
    {place ? <Button kind="secondary" icon="map-marker-radius" title={place === 'fuel' ? 'Find fuel stations nearby' : 'Find mechanics nearby'} onPress={() => router.navigate({ pathname: '/map', params: { kind: place } })} /> : null}
    {guides.length || symptoms.length ? <Card flush>
      {symptoms.map((s, i) => <Row key={s.label} first={i === 0} left={<IconTile name={GUIDE_ICON[s.guideId]} />} title={s.label} right={<Icon name="chevron-right" />} onPress={() => openGuide(s.guideId, s.label)} />)}
      {guides.map((g, i) => <Row key={g.id} first={i === 0 && !symptoms.length} left={<IconTile name={GUIDE_ICON[g.id]} />} title={g.title} right={<Icon name="chevron-right" />} onPress={() => openGuide(g.id)} />)}
    </Card> : hotlines.length ? null : <Empty icon="book-search-outline" title="No guide matches that" body="Try a simpler word, such as smoke or brakes." />}
  </>;
}
/** The whole card is the button. Only the phone is red, so the page stays calm. */
function CallCard({ hotline, onPress }: { hotline: Hotline; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Call ${hotline.label}, ${hotline.number.split('').join(' ')}`} onPress={onPress}
    style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingHorizontal: 4, paddingTop: 14, paddingBottom: space.md, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.sunken : colors.surface })}>
    <Icon name="phone" size={28} color={colors.bad} /><T v="title" accessibilityRole="none" maxFontSizeMultiplier={1.3} style={{ marginTop: 4 }}>{hotline.number}</T><T v="caption" center maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>{hotline.label}</T>
  </Pressable>;
}
function Shortcut({ icon, name, color, quiet, onPress }: { icon: IconName; name: string; color: string; quiet?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={({ pressed }) => ({ flexGrow: 1, flexBasis: '45%', minHeight: 112, justifyContent: 'space-between', gap: space.sm, padding: 16, borderRadius: radius.card, borderWidth: 1, borderColor: quiet ? colors.sunken : colors.border, backgroundColor: quiet || pressed ? colors.sunken : colors.surface })}>
    <Icon name={icon} size={30} color={color} /><T v="strong">{name}</T></Pressable>;
}
