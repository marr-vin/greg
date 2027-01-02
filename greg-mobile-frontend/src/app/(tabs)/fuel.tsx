import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { DateField } from '@/components/DateField';
import { FuelChart } from '@/components/FuelChart';
import { RoadScene } from '@/components/RoadScene';
import { TripList, TripSheet } from '@/components/Trips';
import { Rolling } from '@/components/Rolling';
import { Confirm, Sheet } from '@/components/Sheet';
import { BackHeader, Button, Card, Chip, Empty, Field, IconButton, IconTile, Loading, Row, Screen, T } from '@/components/ui';
import { doneFeedback } from '@/lib/haptics';
import { paintHex } from '@/lib/looks';
import type { Vehicle } from '@/lib/data';
import { formatDate, type ISODate } from '@/lib/dates';
import { cleanLine } from '@/lib/clean';
import { formatNumber, km, newId, parseNumber, plural } from '@/lib/format';
import { averageUse, fillUpsNeeded, predictFuel, type FuelLog } from '@/lib/fuel';
import type { ReminderAccess } from '@/lib/notifications';
import type { Trip } from '@/lib/trips';
import * as check from '@/lib/validate';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { space, type } from '@/theme/tokens';
import { push } from '@/lib/nav';

/** The distance shown before the owner picks one. It isn't carried into a trip they plan. */
const START = '50';
const HOPS = [25, 50, 100, 200];
function LogSheet({ vehicle, onClose }: { vehicle: Vehicle; onClose: () => void }) {
  const { today, update } = useGarage();
  const [distance, setDistance] = useState(''), [litres, setLitres] = useState(''), [notes, setNotes] = useState('');
  const [date, setDate] = useState<ISODate | null>(today), [tried, setTried] = useState(false);
  const e = { distance: check.positive(distance, 'the distance', check.MAX.fillKm), litres: check.positive(litres, 'the litres', check.MAX.litres), date: check.pastDate(date, today, vehicle.year) };
  const save = () => {
    setTried(true);
    if (e.distance || e.litres || e.date || !date) return;
    update((d) => ({ ...d, fuelLogs: [...d.fuelLogs, { id: newId(), vehicleId: vehicle.id, date, distance: parseNumber(distance)!, litres: parseNumber(litres)!, notes: cleanLine(notes) }] }));
    doneFeedback(); onClose();
  };
  return <Sheet open title="Log a fill-up" onClose={onClose} footer={<Button title="Save fill-up" onPress={save} />}>
    <Field label="Distance since last fill-up" unit="km" keyboardType="decimal-pad" value={distance} onChangeText={setDistance} error={tried ? e.distance : null} />
    <Field label="Fuel added" unit="L" keyboardType="decimal-pad" value={litres} onChangeText={setLitres} error={tried ? e.litres : null} hint="Most accurate when you fill the tank each time." />
    <DateField label="Date" value={date} onChange={setDate} today={today} error={tried ? e.date : null} />
    <Field label="Notes (optional)" value={notes} onChangeText={setNotes} maxLength={200} />
  </Sheet>;
}
export default function Fuel() {
  const { phase, vehicle } = useGarage();
  const header = <BackHeader title="Fuel" onBack={() => router.navigate('/')} />;
  if (phase !== 'ready') return <Screen tabs header={header}><Loading label="Loading fuel" /></Screen>;
  if (!vehicle) return <Screen tabs header={header}><Empty icon="gas-station-outline" art={<RoadScene height={130} shape="pickup" paint={paintHex('white')} />} title="No vehicle yet" body="Add a vehicle to log fuel and plan trips." action="Add a vehicle" onAction={() => push('/vehicle/new')} /></Screen>;
  if (vehicle.fuel === 'Electric') return <Screen tabs header={header}><Empty icon="ev-station" title="No fuel to track" body="This vehicle is electric. Fuel logs work with petrol, diesel and hybrid vehicles." /></Screen>;
  return <FuelFor key={vehicle.id} vehicle={vehicle} header={header} />;
}
function FuelFor({ vehicle, header }: { vehicle: Vehicle; header: React.ReactNode }) {
  const { data, update } = useGarage();
  const { colors } = useTheme();
  const [trip, setTrip] = useState(START);
  const [logging, setLogging] = useState(false), [removing, setRemoving] = useState<FuelLog | null>(null);
  const [planning, setPlanning] = useState<Trip | 'new' | null>(null), [access, setAccess] = useState<ReminderAccess | null>(null);
  const logs = data.fuelLogs.filter((l) => l.vehicleId === vehicle.id).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const needed = fillUpsNeeded(logs.length), average = averageUse(logs), error = trip.trim() ? check.positive(trip, 'the distance', check.MAX.tripKm) : null, asked = error ? null : parseNumber(trip), result = asked === null ? null : predictFuel(logs, asked);
  return <Screen tabs header={header}>
    <Card title="How far are you going?">
      {needed ? <><T v="strong">{needed}</T><T tone="textMuted">GREG uses your own fill-ups, so the estimate fits how you drive.</T><Button title="Log a fill-up" onPress={() => setLogging(true)} /></>
        : <><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{HOPS.map((n) => <Chip key={n} fill label={`${n} km`} selected={asked === n} onPress={() => setTrip(String(n))} />)}</View>
          <Field hideLabel label="Trip distance" unit="km" keyboardType="decimal-pad" value={trip} onChangeText={setTrip} error={error} style={{ fontSize: 20, fontFamily: type.strong.fontFamily }} />
          {result ? <View style={{ borderRadius: 20, backgroundColor: colors.goodTint, paddingHorizontal: space.lg, paddingVertical: 16 }} accessibilityLiveRegion="polite"><T v="secondary" tone="text">You’ll need about</T><Rolling label="Estimated fuel" value={formatNumber(result.litres, 2)} unit="L" unitColor={colors.text} /><T v="secondary" tone="text">{result.confidence === 'high' ? 'High' : 'Medium'} confidence, from {plural(result.logs, 'fill-up')}</T></View> : null}</>}
      <Button kind="secondary" icon="calendar-month-outline" title="Set a trip date" onPress={() => setPlanning('new')} />
    </Card>
    <TripList vehicle={vehicle} access={access} onEdit={setPlanning} />
    {average !== null && logs.length > 1 ? <FuelChart logs={logs} average={average} /> : null}
    <Card flush title="Fill-ups" action={needed ? undefined : <Button kind="plain" title="Log" label="Log a fill-up" onPress={() => setLogging(true)} style={{ minHeight: 48, paddingHorizontal: space.md, marginRight: -space.md }} />}>
      {logs.map((l, i) => <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}><Row first={i === 0} left={<IconTile name="gas-station" />} title={formatDate(l.date)} detail={[`${km(l.distance)} since last fill-up`, l.notes].filter(Boolean).join('. ')} right={<T v="section" tabular right>{formatNumber(l.litres, 1)} L</T>} /></View>
        <IconButton icon="trash-can-outline" label={`Delete fill-up from ${formatDate(l.date)}`} color={colors.textMuted} onPress={() => setRemoving(l)} style={{ marginLeft: -space.lg }} /></View>)}
      {!logs.length ? <Row first title="No fill-ups yet" /> : null}
    </Card>
    {planning ? <TripSheet vehicle={vehicle} trip={planning === 'new' ? undefined : planning} distance={needed || error || trip === START ? '' : trip} onClose={() => setPlanning(null)} onAccess={setAccess} /> : null}
    {logging ? <LogSheet vehicle={vehicle} onClose={() => setLogging(false)} /> : null}
    {removing ? <Confirm open title="Delete this fill-up?" body={`${formatDate(removing.date)}: ${km(removing.distance)}, ${formatNumber(removing.litres, 1)} L. Your average will change.`} action="Delete fill-up" onClose={() => setRemoving(null)} onConfirm={() => { update((d) => ({ ...d, fuelLogs: d.fuelLogs.filter((x) => x.id !== removing.id) })); setRemoving(null); }} /> : null}
  </Screen>;
}
