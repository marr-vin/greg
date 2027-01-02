import { useLocalSearchParams } from 'expo-router';
import { BackHeader, Card, Icon, Row, Screen, T } from '@/components/ui';
import { ALL_EMERGENCIES, EMERGENCY_GROUPS } from '@/data/groups';
import { ACCIDENT_CHECKLIST, ESSENTIALS, GUIDES } from '@/lib/emergency';
import { useGarage } from '@/state/GarageStore';
import { push } from '@/lib/nav';

const guideRows = (ids: string[]) => ids.map((id, i) => <Row key={id} first={i === 0} title={GUIDES.find((g) => g.id === id)!.title} right={<Icon name="chevron-right" />} onPress={() => push({ pathname: '/guide/[id]', params: { id } })} />);
/** The guides behind one shortcut. Anything else shows the full list. */
export default function Emergencies() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useGarage();
  const group = EMERGENCY_GROUPS.find((g) => g.id === id);
  if (group) return <Screen header={<BackHeader title={group.name} />}>{group.ask ? <T v="headline">{group.ask}</T> : null}<Card flush>{guideRows(group.guides)}</Card></Screen>;
  const done = (items: { id: string }[]) => `${items.filter((x) => data.ticks[x.id]).length} of ${items.length} done`;
  return <Screen header={<BackHeader title="All emergencies" />}>
    {ALL_EMERGENCIES.map((s) => <Card key={s.title} flush title={s.title}>{guideRows(s.guides)}</Card>)}
    <Card flush title="Checklists">
      <Row first title="After an accident" detail={done(ACCIDENT_CHECKLIST)} right={<Icon name="chevron-right" />} onPress={() => push('/checklist/accident')} />
      <Row title="Keep in your car" detail={done(ESSENTIALS)} right={<Icon name="chevron-right" />} onPress={() => push('/checklist/essentials')} />
    </Card>
  </Screen>;
}
