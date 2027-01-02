import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { BackHeader, Card, Empty, Icon, IconTile, Screen, T } from '@/components/ui';
import { FLAT_TIRE, GUIDES, SYMPTOMS } from '@/lib/emergency';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

function Lines({ items, kind }: { items: string[]; kind: 'steps' | 'dot' | 'dont' }) {
  const { colors } = useTheme();
  return <View style={{ gap: space.md }}>{items.map((t, i) => <View key={t} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
    {kind === 'steps' ? <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}><T v="button" tabular maxFontSizeMultiplier={1.2} style={{ color: colors.onPrimary }}>{i + 1}</T></View> : kind === 'dont' ? <IconTile name="close" size={32} tint={colors.bad} color="#FFFFFF" />
      : <View style={{ width: 16, height: 26, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent }} /></View>}<T style={{ flex: 1, fontSize: 17, lineHeight: 26, paddingTop: kind === 'steps' || kind === 'dont' ? 3 : 0 }}>{t}</T></View>)}</View>;
}
export default function GuideScreen() {
  const { id, symptom } = useLocalSearchParams<{ id: string; symptom?: string }>();
  const { colors } = useTheme();
  const g = GUIDES.find((x) => x.id === id);
  if (!g) return <Screen header={<BackHeader title="Guide" />}><Empty icon="book-off-outline" title="Guide not found" body="Go back and pick another one." /></Screen>;
  const hit = SYMPTOMS.find((s) => s.label === symptom && s.guideId === id);
  const block = (title: string, items: string[] | undefined, kind: 'steps' | 'dot' | 'dont') => (items?.length ? <Card title={title} style={kind === 'dont' ? { backgroundColor: colors.badTint, borderColor: colors.badLine } : null}><Lines items={items} kind={kind} /></Card> : null);
  return <Screen header={<BackHeader title={g.title} />}>
    {hit ? <View style={{ borderRadius: radius.card, backgroundColor: colors.warnTint, padding: space.lg }}><T v="section">{hit.label}</T><T>{hit.meaning}</T></View> : null}
    {id === 'flat-tire' ? <View style={{ flexDirection: 'row', gap: space.md, borderRadius: radius.card, borderWidth: 1, borderColor: colors.badLine, backgroundColor: colors.badTint, padding: space.lg }}><Icon name="alert" color={colors.bad} /><T v="section" style={{ flex: 1 }}>{FLAT_TIRE.warning}</T></View> : null}
    {block('What to do', g.steps, 'steps')}
    {block('Do not', g.donts, 'dont')}
    {block('Important', g.important, 'dot')}
    {block('Fitting the spare', g.spareSteps, 'steps')}
    {id === 'flat-tire' ? block('What you need', FLAT_TIRE.kit, 'dot') : null}
    {block('Jump-starting', g.jumpStart, 'steps')}
    {g.subsections?.map((s) => <View key={s.title}>{block(s.title, s.steps, s.steps.length > 1 ? 'steps' : 'dot')}</View>)}
    {block('Signs', g.signs, 'dot')}
    {block('Things to check', g.checks, 'dot')}
    {block('After crossing', g.after, 'dot')}
    {block('Prevention', g.prevention, 'dot')}
    <T v="secondary">This is general guidance. If anyone is hurt or in danger, call 193 for an ambulance, 192 for fire or 191 for the police first.</T>
  </Screen>;
}
