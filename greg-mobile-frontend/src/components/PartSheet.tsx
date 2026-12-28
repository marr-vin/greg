import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { CONDITIONS, PART_BY_KEY, REFERENCE_PHOTO } from '@/data/components';
import { addService, partState, patchVehicle, serviceHistory, type Vehicle } from '@/lib/data';
import { formatDate, type ISODate } from '@/lib/dates';
import { km, newId, parseNumber } from '@/lib/format';
import { gaugeText, intervalText, remainingBoth, usedShare } from '@/lib/status';
import * as check from '@/lib/validate';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { doneFeedback } from '@/lib/haptics';
import { PART_ICON } from './icons';
import { DateField } from './DateField';
import { Arrive } from './motion';
import { Sheet } from './Sheet';
import { StatusBadge, useStatusLook } from './StatusBadge';
import { Gauge } from './Gauge';
import { Banner, Button, Card, Field, Icon, IconTile, Row, T } from './ui';

/** One sheet with three faces, so a sheet never has to open on top of another. */
export function PartSheet({ vehicle, partKey, onClose }: { vehicle: Vehicle; partKey: string; onClose: () => void }) {
  const [face, setFace] = useState<'detail' | 'log' | 'interval'>('detail');
  const [saved, setSaved] = useState(false);
  const back = () => setFace('detail');
  if (face === 'log') return <LogService vehicle={vehicle} partKey={partKey} onClose={onClose} onDone={back} onSaved={() => { doneFeedback(); setSaved(true); back(); }} />;
  if (face === 'interval') return <EditInterval vehicle={vehicle} partKey={partKey} onClose={onClose} onDone={back} />;
  return <Detail vehicle={vehicle} partKey={partKey} onClose={onClose} saved={saved} onLog={() => { setSaved(false); setFace('log'); }} onInterval={() => setFace('interval')} />;
}
type Face = { vehicle: Vehicle; partKey: string; onClose: () => void };

function Detail({ vehicle, partKey, onClose, saved, onLog, onInterval }: Face & { saved: boolean; onLog: () => void; onInterval: () => void }) {
  const { data, today, update } = useGarage();
  const { colors } = useTheme();
  const s = partState(data, vehicle, partKey, today);
  const look = useStatusLook()(s.status), dial = gaugeText(s), other = remainingBoth(s).filter((t) => t !== (dial ? `${dial.value} ${dial.unit}` : ''));
  const history = serviceHistory(data, vehicle.id, partKey);
  const condition = data.conditions[vehicle.id]?.[partKey];
  const choices = CONDITIONS[partKey], photo = REFERENCE_PHOTO[partKey];
  const choose = (value: string) => update((d) => ({ ...d, conditions: { ...d.conditions, [vehicle.id]: { ...d.conditions[vehicle.id], [partKey]: { value, date: today } } } }));
  return <Sheet full open title={s.part.label} onClose={onClose} footer={<Button title="Log service" icon="wrench" onPress={onLog} />}>
    {saved ? <Arrive style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.goodTint, borderRadius: radius.field, padding: space.md }}><Icon name="check-circle" size={32} color={colors.accent} /><T v="strong" accessibilityLiveRegion="polite" style={{ flex: 1 }}>Service saved</T></Arrive> : null}
    <Card style={{ paddingVertical: 22 }}>
      <View style={{ alignItems: 'center', gap: space.md }}>
        {dial ? <Gauge used={usedShare(s, s.interval) ?? 0} color={look.fill} value={dial.value} unit={dial.unit} /> : <IconTile size={88} name={PART_ICON[partKey]} tint={look.tint} />}
        <StatusBadge status={s.status} /><T center tone="textMuted">{s.part.why}</T>
        {other.length ? <T v="label" center tabular>{`Also ${other.join(', ')}`}</T> : null}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.md, borderTopWidth: 1, borderColor: colors.border, paddingTop: space.lg }}>
        <Fact label="Last service" lines={s.last ? [formatDate(s.last.date), s.last.odometer !== null ? km(s.last.odometer) : null] : ['No record']} />
        {s.dueOdometer !== null || s.dueDate ? <Fact right label={s.dueOdometer !== null && s.dueDate ? 'Due, whichever is first' : 'Due'} lines={[s.dueDate ? formatDate(s.dueDate) : null, s.dueOdometer !== null ? km(s.dueOdometer) : null]} /> : null}</View>
    </Card>
    <Card flush><Row first title={s.interval ? intervalText(s.interval) : 'No service interval yet'} detail={s.customInterval ? 'Set by you' : s.interval ? 'General guide. Your owner’s manual comes first' : 'Add the one in your owner’s manual'} right={<Icon name="pencil-outline" size={20} />} onPress={onInterval} /></Card>
    {choices ? <View style={{ gap: space.sm }}>
      <Card flush title={choices.question}>{choices.options.map((o, i) => { const on = condition?.value === o.value;
        return <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={o.label} onPress={() => choose(o.value)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
          <Image source={o.image} style={{ width: 96, height: 64, borderRadius: radius.photo }} resizeMode="cover" /><T v="strong" style={{ flex: 1 }}>{o.label}</T>
          <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} size={26} color={on ? colors.primary : colors.control} /></Pressable>; })}</Card>
      <T v="secondary">{condition ? `Checked ${formatDate(condition.date)}. ` : ''}Your answer is saved with this part. It does not change the status.</T></View> : null}
    {photo ? <View style={{ gap: space.sm }}><Image source={photo.image} style={{ width: '100%', height: 200, borderRadius: radius.card }} resizeMode="cover" accessibilityLabel={photo.caption} /><T v="secondary">{photo.caption}</T></View> : null}
    {history.length > 1 ? <Card flush title="Earlier services">{history.slice(1, 6).map((h, i) => <Row key={h.id} first={i === 0} title={formatDate(h.date)} detail={h.notes || undefined} right={h.odometer !== null ? <T v="secondary" tabular right>{km(h.odometer)}</T> : undefined} />)}</Card> : null}
    {vehicle.restored.includes(partKey) ? <Button kind="secondary" title="Hide this part again" onPress={() => { update((d) => patchVehicle(d, vehicle.id, { restored: vehicle.restored.filter((k) => k !== partKey) })); onClose(); }} /> : null}
  </Sheet>;
}
const Fact = ({ label, lines, right }: { label: string; lines: (string | null)[]; right?: boolean }) =>
  <View><T v="secondary" right={right}>{label}</T>{lines.filter((l) => l).map((l) => <T key={l} v="label" tabular right={right}>{l}</T>)}</View>;
function LogService({ vehicle, partKey, onClose, onDone, onSaved }: Face & { onDone: () => void; onSaved: () => void }) {
  const { today, update } = useGarage();
  const [date, setDate] = useState<ISODate | null>(today);
  const [reading, setReading] = useState(String(vehicle.odometer));
  const [notes, setNotes] = useState('');
  const [tried, setTried] = useState(false);
  const dateError = check.pastDate(date, today), readingError = reading.trim() ? check.odometer(reading) : null;
  const value = parseNumber(reading);
  const save = () => {
    setTried(true);
    if (dateError || readingError || !date) return;
    update((d) => addService(d, { id: newId(), vehicleId: vehicle.id, part: partKey, date, odometer: value === null ? null : Math.round(value), notes: notes.trim() }));
    onSaved();
  };
  return <Sheet open title={`Log service: ${PART_BY_KEY[partKey].label.toLowerCase()}`} onClose={onClose} footer={<><Button title="Save service" onPress={save} /><Button kind="secondary" title="Back" onPress={onDone} /></>}>
    <DateField label="Service date" value={date} onChange={setDate} today={today} error={tried ? dateError : null} />
    <Field label="Odometer at service (optional)" unit="km" keyboardType="number-pad" value={reading} onChangeText={setReading} error={tried ? readingError : null}
      hint={value !== null && value > vehicle.odometer ? `This also moves your odometer from ${km(vehicle.odometer)} to ${km(value)}.` : 'Change this if the service was done earlier.'} />
    <Field label="Notes (optional)" placeholder="Garage, parts used, cost" value={notes} onChangeText={setNotes} multiline maxLength={300} />
  </Sheet>;
}
function EditInterval({ vehicle, partKey, onClose, onDone }: Face & { onDone: () => void }) {
  const { update } = useGarage();
  const part = PART_BY_KEY[partKey], now = vehicle.intervals[partKey] ?? part.interval;
  const [distance, setDistance] = useState(now?.km ? String(now.km) : '');
  const [months, setMonths] = useState(now?.months ? String(now.months) : '');
  const [error, setError] = useState<string | null>(null);
  const set = (intervals: Vehicle['intervals']) => { update((d) => patchVehicle(d, vehicle.id, { intervals })); onDone(); };
  const save = () => {
    if (!distance.trim() && !months.trim()) return setError('Enter a distance, a number of months, or both');
    const bad = (distance.trim() && check.positive(distance, 'the distance')) || (months.trim() && check.positive(months, 'the months'));
    if (bad) return setError(bad);
    if (months.trim() && !Number.isInteger(parseNumber(months))) return setError('Use whole months');
    set({ ...vehicle.intervals, [partKey]: { km: parseNumber(distance), months: parseNumber(months) } });
  };
  const { [partKey]: custom, ...others } = vehicle.intervals;
  return <Sheet open title={`Interval: ${part.label.toLowerCase()}`} onClose={onClose} footer={<><Button title="Save interval" onPress={save} /><Button kind="secondary" title="Back" onPress={onDone} /></>}>
    <Banner text="Use the figures in your owner's manual. This changes this vehicle only." />
    <Field label="Distance between services" unit="km" keyboardType="number-pad" value={distance} onChangeText={(t) => { setDistance(t); setError(null); }} />
    <Field label="Time between services" unit="months" keyboardType="number-pad" value={months} onChangeText={(t) => { setMonths(t); setError(null); }} error={error} />
    {custom ? <Button kind="plain" title={part.interval ? `Go back to ${intervalText(part.interval).toLowerCase()}` : 'Remove this interval'} onPress={() => set(others)} /> : null}
  </Sheet>;
}
