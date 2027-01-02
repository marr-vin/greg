import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { BackHeader, Screen, T } from '@/components/ui';
import { LEGAL_DATE, readLegal } from '@/lib/publisher';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
/** The privacy policy and terms. They are part of the app, so they open with no signal. */
export default function Legal() {
  const { id } = useLocalSearchParams<{ id: string }>(), { colors } = useTheme();
  const doc = readLegal(id === 'terms' ? 'terms' : 'privacy');
  return <Screen header={<BackHeader title={doc.title} />}>
    <View style={{ gap: space.sm }}><T v="secondary">Last updated {LEGAL_DATE}</T><T>{doc.intro}</T></View>
    {doc.sections.map((s) => <View key={s.title} style={{ gap: space.sm }}><T v="section">{s.title}</T>
      {s.body?.map((p) => <T key={p}>{p}</T>)}
      {s.list?.map((p) => <View key={p} style={{ flexDirection: 'row', gap: space.md }}><View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 9, backgroundColor: colors.primary }} /><T style={{ flex: 1 }}>{p}</T></View>)}</View>)}
  </Screen>;
}
