import { useState } from 'react';
import { View } from 'react-native';
import type { Vehicle } from '@/lib/data';
import { cleanLine } from '@/lib/clean';
import { formatDate, type ISODate } from '@/lib/dates';
import { newId, parseNumber } from '@/lib/format';
import { doneFeedback } from '@/lib/haptics';
import { requestReminders, type ReminderAccess } from '@/lib/notifications';
import { countdown, saveTrip, tripName, tripNeeds, tripReminderDate, upcomingTrips, weekday, type Trip, type TripReminder } from '@/lib/trips';
import * as check from '@/lib/validate';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { DateField } from './DateField';
import { ReminderNote } from './ReminderNote';
import { Confirm, Sheet } from './Sheet';
import { Banner, Button, Card, Choice, Field, IconButton, IconTile, Row, T } from './ui';

const REMIND: { value: TripReminder; label: string }[] = [{ value: 'day', label: 'On the day' }, { value: 'before', label: 'The day before' }, { value: 'none', label: 'No reminder' }];
const WHEN: Record<TripReminder, string> = { day: "You'll get it at 6:00 in the morning.", before: "You'll get it at 6:00 in the evening.", none: '' };

export function TripSheet({ vehicle, trip, distance: start, onClose, onAccess }: { vehicle: Vehicle; trip?: Trip; distance?: string; onClose: () => void; onAccess: (a: ReminderAccess | null) => void }) {
  const { today, update } = useGarage();
  const [date, setDate] = useState<ISODate | null>(trip?.date ?? null), [remind, setRemind] = useState<TripReminder>(trip?.remind ?? 'day');
  const [place, setPlace] = useState(trip?.place ?? ''), [distance, setDistance] = useState(trip ? (trip.distance === null ? '' : String(trip.distance)) : (start ?? ''));
  const [tried, setTried] = useState(false);
  const e = { date: !date ? 'Pick a day for your trip' : date < today ? 'Choose today or a later date' : null, distance: distance.trim() ? check.positive(distance, 'the distance', check.MAX.tripKm) : null };
  const late = !!date && remind !== 'none' && !tripReminderDate({ date, remind }, today, new Date().getHours());
  const save = async () => {
    setTried(true);
    if (e.date || e.distance || !date) return;
    const next: Trip = { id: trip?.id ?? newId(), vehicleId: vehicle.id, date, place: cleanLine(place), distance: distance.trim() ? parseNumber(distance) : null, remind };
    update((d) => saveTrip(d, next, today));
    doneFeedback(); onClose();
    onAccess(remind === 'none' || late ? null : await requestReminders());
  };
  // A full page with the typing first: the keyboard opens from the bottom, so it can never cover these two boxes.
  return <Sheet full open title={trip ? 'Edit trip' : 'Plan a trip'} onClose={onClose} footer={<Button title="Save trip" onPress={() => void save()} />}>
    <Field label="Where to? (optional)" placeholder="For example, Kumasi" value={place} onChangeText={setPlace} maxLength={40} returnKeyType="done" />
    <Field label="How far? (optional)" unit="km" keyboardType="decimal-pad" returnKeyType="done" selectTextOnFocus value={distance} onChangeText={setDistance} error={tried ? e.distance : null} />
    <DateField label="Trip date" value={date} onChange={setDate} today={today} future error={tried ? e.date : null} />
    <View style={{ gap: space.sm }}><Choice label="Remind me" options={REMIND} value={remind} onChange={setRemind} />
      {late ? <Banner kind="warn" text="It's too late for that reminder. Pick another one or a later date." /> : WHEN[remind] ? <T v="secondary">{WHEN[remind]}</T> : null}</View>
  </Sheet>;
}

export function TripList({ vehicle, access, onEdit }: { vehicle: Vehicle; access: ReminderAccess | null; onEdit: (t: Trip) => void }) {
  const { data, today, update } = useGarage();
  const { colors } = useTheme();
  const [removing, setRemoving] = useState<Trip | null>(null);
  const trips = upcomingTrips(data, vehicle.id, today);
  if (!trips.length) return null;
  return <>
    <Card flush title="Your trips">
      {trips.map((t, i) => <Row key={t.id} first={i === 0} left={<IconTile name="calendar-month-outline" />} title={tripName(t)} label={`${tripName(t)}, ${countdown(t.date, today)}. Edit`}
        detail={[`${countdown(t.date, today)}, ${weekday(t.date)} ${formatDate(t.date)}`, tripNeeds(data, t)].filter(Boolean).join('\n')} onPress={() => onEdit(t)}
        right={<IconButton icon="close" label={`Delete ${tripName(t)}, ${formatDate(t.date)}`} color={colors.textMuted} onPress={() => setRemoving(t)} style={{ marginRight: -space.md }} />} />)}
    </Card>
    <ReminderNote access={access} what="trip" />
    {removing ? <Confirm open title="Delete this trip?" body={`${tripName(removing)}, ${formatDate(removing.date)}`} action="Delete trip" onClose={() => setRemoving(null)} onConfirm={() => { update((d) => ({ ...d, trips: d.trips.filter((x) => x.id !== removing.id) })); setRemoving(null); }} /> : null}
  </>;
}
