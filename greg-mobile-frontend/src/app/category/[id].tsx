import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { PartSheet } from '@/components/PartSheet';
import { StatusBadge } from '@/components/StatusBadge';
import { BackHeader, Card, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { categoryHeadline, categoryStates } from '@/lib/categories';
import { remainingText, STATUS_LABEL } from '@/lib/status';
import { useGarage } from '@/state/GarageStore';

/** One section of Vitals, or every overdue or urgent part when the id is "overdue". */
export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { phase, vehicle, states } = useGarage();
  const [part, setPart] = useState<string | null>(null);
  const found = id === 'overdue' ? { name: 'Needs attention', states: states.filter((s) => s.status === 'overdue' || s.status === 'act_now') } : categoryStates(states).find((c) => c.id === id);
  const header = <BackHeader title={found?.name ?? 'Vitals'} />;
  if (phase === 'loading') return <Screen header={header}><Loading label="Loading parts" /></Screen>;
  if (!vehicle || !found) return <Screen header={header}><Empty icon="car-wrench" title="Nothing here" body="Go back to Vitals and pick a category." /></Screen>;
  return <Screen header={header}>
    <T v="headline">{id === 'overdue' && !found.states.length ? 'Nothing is overdue now' : categoryHeadline(found.states)}</T>
    {found.states.length ? <Card flush>{found.states.map((s, i) => {
      const blank = s.status === 'no_record';
      return <Row key={s.part.key} first={i === 0} title={s.part.label} detail={blank ? 'No date yet' : remainingText(s)} label={blank ? `${s.part.label}, ${STATUS_LABEL.no_record}. Add date` : `${s.part.label}, ${STATUS_LABEL[s.status]}, ${remainingText(s)}`}
        right={blank ? <T v="label" tone="primary">Add date</T> : <StatusBadge status={s.status} />} onPress={() => setPart(s.part.key)} />;
    })}</Card> : null}
    {part ? <PartSheet key={part} vehicle={vehicle} partKey={part} onClose={() => setPart(null)} /> : null}
  </Screen>;
}
