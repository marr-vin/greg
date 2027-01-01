import { useLocalSearchParams } from 'expo-router';
import { BackHeader, Button, Card, CheckRow, Screen, T } from '@/components/ui';
import { ACCIDENT_CHECKLIST, ESSENTIALS } from '@/lib/emergency';
import { useGarage } from '@/state/GarageStore';
export default function Checklist() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, update } = useGarage();
  const essentials = id === 'essentials', items = essentials ? ESSENTIALS : ACCIDENT_CHECKLIST;
  const done = items.filter((x) => data.ticks[x.id]).length;
  return <Screen header={<BackHeader title={essentials ? 'Keep in your car' : 'After an accident'} />} footer={done ? <Button kind="secondary" title="Clear ticks" onPress={() => update((d) => ({ ...d, ticks: { ...d.ticks, ...Object.fromEntries(items.map((x) => [x.id, false])) } }))} /> : undefined}>
    <T tone="textMuted">{done} of {items.length} done. Your ticks stay when you close the app.</T>
    <Card flush>{items.map((x, i) => <CheckRow key={x.id} first={i === 0} title={x.text} checked={!!data.ticks[x.id]} onPress={() => update((d) => ({ ...d, ticks: { ...d.ticks, [x.id]: !d.ticks[x.id] } }))} />)}</Card>
  </Screen>;
}
