import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ADVICE, type Sign } from '@/data/advice';
import { CONDITIONS, PART_BY_KEY, REFERENCE_PHOTO } from '@/data/components';
import { pictureMeaning, toggleSign } from '@/lib/alerts';
import { addService, partState, patchVehicle, serviceHistory, type Vehicle } from '@/lib/data';
import { cleanNotes } from '@/lib/clean';
import { formatDate, type ISODate } from '@/lib/dates';
import { km, newId, parseNumber } from '@/lib/format';
import { gaugeText, intervalText, remainingBoth, usedShare } from '@/lib/status';
import { odometerOn } from '@/lib/usage';
import * as check from '@/lib/validate';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { doneFeedback, tapFeedback } from '@/lib/haptics';
import { PART_ICON } from './icons';
import { DateField } from './DateField';
import { Arrive } from './motion';
import { PartPicture } from './PartPicture';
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
  const paint = useStatusLook(), look = paint(s.status), advice = ADVICE[partKey], dial = gaugeText(s), other = remainingBoth(s).filter((t) => t !== (dial ? `${dial.value} ${dial.unit}` : ''));
  const history = serviceHistory(data, vehicle.id, partKey);
  const condition = data.conditions[vehicle.id]?.[partKey];
  const noticed = data.signs[vehicle.id]?.[partKey]?.ids ?? [];
  const [more, setMore] = useState(false);
  const choices = CONDITIONS[partKey], picked = choices?.options.find((o) => o.value === condition?.value), meaning = picked && pictureMeaning(partKey, picked, vehicle.fuel), photo = REFERENCE_PHOTO[partKey];
  const choose = (value: string) => update((d) => ({ ...d, conditions: { ...d.conditions, [vehicle.id]: { ...d.conditions[vehicle.id], [partKey]: { value, date: today } } } }));
  return <Sheet full open title={s.part.label} onClose={onClose} footer={<Button title={s.part.check ? 'Log a check' : 'Log service'} icon="wrench" onPress={onLog} />}>
    {saved ? <Arrive style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.goodTint, borderRadius: radius.field, padding: space.md }}><Icon name="check-circle" size={32} color={colors.accent} /><T v="strong" accessibilityLiveRegion="polite" style={{ flex: 1 }}>{s.part.check ? 'Check saved' : 'Service saved'}</T></Arrive> : null}
    <Card style={{ paddingVertical: 22 }}>
      <View style={{ alignItems: 'center', gap: space.md }}>
        {dial ? <Gauge used={usedShare(s, s.interval) ?? 0} color={paint(s.schedule).fill} value={dial.value} unit={dial.unit} /> : <IconTile size={88} name={PART_ICON[partKey]} tint={look.tint} />}
        <StatusBadge status={s.status} /><T center tone="textMuted">{s.part.why}</T>
        {other.length ? <T v="label" center tabular>{`Also ${other.join(', ')}`}</T> : null}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.md, borderTopWidth: 1, borderColor: colors.border, paddingTop: space.lg }}>
        <Fact label={s.part.check ? 'Last check' : 'Last service'} lines={s.last ? [formatDate(s.last.date), s.last.odometer !== null ? km(s.last.odometer) : null] : ['No record']} />
        {s.dueOdometer !== null || s.dueDate ? <Fact right label={s.dueOdometer !== null && s.dueDate ? 'Due, whichever is first' : 'Due'} lines={[s.dueDate ? formatDate(s.dueDate) : null, s.dueOdometer !== null ? km(s.dueOdometer) : null]} /> : null}</View>
    </Card>
    {s.alert ? <View accessibilityLiveRegion="polite" style={{ backgroundColor: look.tint, borderRadius: radius.card, padding: space.lg, gap: space.md }}>
      <View style={{ flexDirection: 'row', gap: space.md }}><Icon name={s.alert.level === 'now' ? 'alert-octagon' : 'alert'} size={28} color={s.alert.level === 'now' ? colors.bad : colors.warn} />
        <View style={{ flex: 1, gap: space.xs }}><T v="section">{s.alert.level === 'now' ? 'Act now' : 'Check soon'}</T>{s.alert.acts.map((a) => <T key={a}>{a}</T>)}<T v="secondary">{`Once it’s sorted, log ${s.part.check ? 'a check' : 'the service'} and this clears.`}</T></View></View>
      <Button kind={s.alert.level === 'now' ? 'danger' : 'secondary'} icon="map-marker-radius" title="Find a mechanic" onPress={() => { onClose(); router.navigate({ pathname: '/map', params: { kind: 'mechanic' } }); }} style={s.alert.level === 'now' ? null : { backgroundColor: colors.surface }} /></View> : null}
    {advice?.warning ? <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.badTint, borderWidth: 1, borderColor: colors.badLine, borderRadius: radius.card, padding: space.lg }}>
      <PartPicture name="no-water" width={84} /><View style={{ flex: 1, gap: 2 }}><T v="strong" tone="dangerText">{advice.warning.title}</T><T v="secondary" tone="text">{advice.warning.text}</T></View></View> : null}
    <Card flush><Row first title={s.interval ? intervalText(s.interval) : advice ? 'No fixed schedule' : 'No service interval yet'} detail={s.customInterval ? `Set by you${advice ? `. ${advice.schedule}` : ''}` : advice ? advice.schedule + (advice.schedule.includes('manual') ? '' : ' Your owner’s manual comes first.') : s.interval ? 'General guide. Your owner’s manual comes first' : 'Add the one in your owner’s manual'} right={<Icon name="pencil-outline" size={20} />} onPress={onInterval} /></Card>
    {choices ? <Card title={choices.question}>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: space.sm }}>{choices.options.map((o) => { const on = picked === o;
        return <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={o.label} onPress={() => choose(o.value)} style={{ flex: 1, gap: 6 }}>
          <View style={{ borderRadius: radius.photo + 3, borderWidth: 3, borderColor: on ? colors.primary : 'transparent', overflow: 'hidden' }}>
            {o.picture ? <PartPicture name={o.picture} /> : <View style={{ width: '100%', aspectRatio: 1, borderRadius: radius.photo, overflow: 'hidden' }}><Image source={o.image} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" /></View>}
            {on ? <View style={{ position: 'absolute', top: 4, right: 4, borderRadius: radius.full, backgroundColor: colors.surface }}><Icon name="check-circle" size={22} color={colors.primary} /></View> : null}</View>
          <T v="caption" tone="text" center>{o.label}</T></Pressable>; })}</View>
      {meaning ? <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}><View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 7, backgroundColor: paint(meaning.level === 'now' ? 'act_now' : meaning.level === 'soon' ? 'check_soon' : 'good').fill }} />
        <T v="secondary" tone="text" style={{ flex: 1 }}>{`${meaning.says} Checked ${formatDate(condition!.date)}.`}</T></View> : <T v="secondary">Tap the closest one. GREG tells you if it needs attention.</T>}
    </Card> : null}
    {photo ? <View style={{ gap: space.sm }}><Image source={photo.image} style={{ width: '100%', height: 200, borderRadius: radius.card }} resizeMode="cover" accessibilityLabel={photo.caption} /><T v="secondary">{photo.caption}</T></View> : null}
    {advice ? <Card flush title="Have you noticed any of these?">{advice.signs.map((x, i) => <SignRow key={x.id} first={i === 0} sign={x} on={noticed.includes(x.id)} onPress={() => update((d) => toggleSign(d, vehicle.id, partKey, x.id, today))} />)}</Card> : null}
    {advice?.when ? <Card flush><Row first title="Good times to check" state={{ expanded: more }} right={<Icon name={more ? 'chevron-up' : 'chevron-down'} />} onPress={() => setMore(!more)} />
      {more ? <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm }}>{advice.when.map((w) => <View key={w} style={{ flexDirection: 'row', gap: space.sm }}><Icon name="check" size={20} color={colors.accent} /><T v="secondary" tone="text" style={{ flex: 1 }}>{w}</T></View>)}</View> : null}</Card> : null}
    {history.length > 1 ? <Card flush title={s.part.check ? 'Earlier checks' : 'Earlier services'}>{history.slice(1, 6).map((h, i) => <Row key={h.id} first={i === 0} title={formatDate(h.date)} detail={h.notes || undefined} right={h.odometer !== null ? <T v="secondary" tabular right>{km(h.odometer)}</T> : undefined} />)}</Card> : null}
    {vehicle.restored.includes(partKey) ? <Button kind="secondary" title="Hide this part again" onPress={() => { update((d) => patchVehicle(d, vehicle.id, { restored: vehicle.restored.filter((k) => k !== partKey) })); onClose(); }} /> : null}
  </Sheet>;
}
/** Not a to-do, so a ticked sign is marked, never crossed out. */
function SignRow({ sign, on, onPress, first }: { sign: Sign; on: boolean; onPress: () => void; first: boolean }) {
  const { colors } = useTheme();
  return <Row first={first} role="checkbox" state={{ checked: on }} title={sign.title} detail={sign.detail} onPress={() => { tapFeedback(); onPress(); }}
    left={<Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} size={26} color={on ? (sign.level === 'now' ? colors.bad : colors.warn) : colors.control} />} />;
}
const Fact = ({ label, lines, right }: { label: string; lines: (string | null)[]; right?: boolean }) =>
  <View><T v="secondary" right={right}>{label}</T>{lines.filter((l) => l).map((l) => <T key={l} v="label" tabular right={right}>{l}</T>)}</View>;
function LogService({ vehicle, partKey, onClose, onDone, onSaved }: Face & { onDone: () => void; onSaved: () => void }) {
  const { today, update } = useGarage();
  const [date, setDate] = useState<ISODate | null>(today);
  const [reading, setReading] = useState(String(vehicle.odometer));
  const [notes, setNotes] = useState('');
  const [tried, setTried] = useState(false);
  const dateError = check.pastDate(date, today, vehicle.year), readingError = !vehicle.usage && reading.trim() ? check.odometer(reading) : null;
  // Where GREG keeps count, it knows the reading for any date, so there is no number to look up.
  const counted = vehicle.usage && date ? odometerOn(vehicle, date) : null, value = vehicle.usage ? counted : parseNumber(reading);
  const part = PART_BY_KEY[partKey], what = part.check ? 'check' : 'service';
  const save = () => {
    setTried(true);
    if (dateError || readingError || !date) return;
    update((d) => addService(d, { id: newId(), vehicleId: vehicle.id, part: partKey, date, odometer: value === null ? null : Math.round(value), notes: cleanNotes(notes) }));
    onSaved();
  };
  return <Sheet open title={`Log ${part.check ? 'a check' : 'service'}: ${part.label.toLowerCase()}`} onClose={onClose} footer={<><Button title={`Save ${what}`} onPress={save} /><Button kind="secondary" title="Back" onPress={onDone} /></>}>
    <DateField label={part.check ? 'Check date' : 'Service date'} value={date} onChange={setDate} today={today} error={tried ? dateError : null} />
    {vehicle.usage ? counted !== null && !dateError ? <T v="secondary">GREG will save this at about {km(counted)}.</T> : null : <Field label={`Odometer at ${what} (optional)`} unit="km" keyboardType="number-pad" value={reading} onChangeText={setReading} error={tried ? readingError : null}
      hint={value !== null && value > vehicle.odometer ? `This also moves your odometer from ${km(vehicle.odometer)} to ${km(value)}.` : `Change this if the ${what} was done earlier.`} />}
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
    const bad = (distance.trim() && check.positive(distance, 'the distance', check.MAX.intervalKm)) || (months.trim() && check.positive(months, 'the months', check.MAX.intervalMonths));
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
