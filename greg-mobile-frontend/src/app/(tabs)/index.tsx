import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { DateField } from '@/components/DateField';
import { FuelUse, readSpend, spendError, type Spend } from '@/components/FuelUse';
import { PART_ICON } from '@/components/icons';
import { DriveIn, RoadScene } from '@/components/RoadScene';
import { Rolling } from '@/components/Rolling';
import { ReminderNote } from '@/components/ReminderNote';
import { Confirm, Sheet } from '@/components/Sheet';
import { StatusBadge, useStatusLook } from '@/components/StatusBadge';
import { TimeField } from '@/components/TimeField';
import { Banner, Button, Card, CheckRow, Choice, Empty, Field, Icon, IconButton, IconTile, Loading, Row, Screen, T, TabHeader, type IconName } from '@/components/ui';
import { needsAttention, nextByDistance, patchVehicle, removeVehicle, setOdometer, vehicleName, type Task, type Vehicle } from '@/lib/data';
import { cleanLine } from '@/lib/clean';
import { formatDate, type ISODate } from '@/lib/dates';
import { formatNumber, km, newId, parseNumber } from '@/lib/format';
import { guessShape, paintHex } from '@/lib/looks';
import { useFuelPrices } from '@/lib/fuelPrices';
import { doneFeedback } from '@/lib/haptics';
import { fillUpsNeeded, predictFuel } from '@/lib/fuel';
import { countdown, tripName, tripNeeds, upcomingTrips } from '@/lib/trips';
import { requestReminders, type ReminderAccess } from '@/lib/notifications';
import { formatTime, nowMinutes, taskReminder, TASK_REMIND, TASK_TIME, type TaskReminder } from '@/lib/tasks';
import { remainingText } from '@/lib/status';
import { newOdometer, odometer, words } from '@/lib/validate';
import { useAuth } from '@/state/AuthContext';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space, touch } from '@/theme/tokens';
import { push } from '@/lib/nav';

function Avatar({ name }: { name: string }) {
  const { colors } = useTheme();
  const letters = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
  return <Pressable accessibilityRole="button" accessibilityLabel="Profile and settings" onPress={() => router.navigate('/profile')} style={{ width: touch, height: touch, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: 48, height: 48, borderRadius: radius.full, backgroundColor: colors.sunken, alignItems: 'center', justifyContent: 'center' }}>
      {letters ? <T v="strong" maxFontSizeMultiplier={1.2}>{letters}</T> : <Icon name="account-outline" color={colors.text} />}
    </View>
  </Pressable>;
}
function OdometerSheet({ vehicle, onClose }: { vehicle: Vehicle; onClose: () => void }) {
  const { update, today } = useGarage(), counting = !!vehicle.usage;
  const [text, setText] = useState(''), [fuel, setFuel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    // A worked-out number can be too high, so a dashboard reading may also bring it down.
    const problem = counting ? odometer(text) : newOdometer(text, vehicle.odometer);
    if (problem) return setError(problem);
    update((d) => setOdometer(d, vehicle.id, Math.round(parseNumber(text)!), today));
    doneFeedback(); onClose();
  };
  if (fuel) return <FuelSheet vehicle={vehicle} onClose={onClose} onBack={() => setFuel(false)} />;
  const u = vehicle.usage, source = !u ? null : u.spend === null ? `${formatNumber(u.daily, u.daily % 1 ? 1 : 0)} km a day` : `GH₵${formatNumber(u.spend, u.spend % 1 ? 2 : 0)} of fuel a ${u.per}`;
  return <Sheet open title="Update odometer" onClose={onClose} footer={<Button title="Save reading" onPress={save} />}>
    <T tone="textMuted">{counting ? `GREG keeps count for you, from ${source}. If your dashboard shows something else, type it here.` : `Last reading: ${km(vehicle.odometer)}`}</T>
    <Field label={counting ? 'Dashboard reading' : 'New reading'} unit="km" keyboardType="number-pad" autoFocus value={text} onChangeText={(t) => { setText(t); setError(null); }} error={error} onSubmitEditing={save} />
    <Card flush><Row first left={<IconTile name={vehicle.fuel === 'Electric' ? 'map-marker-distance' : 'gas-station'} />} title={counting ? (vehicle.fuel === 'Electric' ? 'Change my daily distance' : 'Change my fuel') : 'Let GREG keep count'} detail={counting ? undefined : vehicle.fuel === 'Electric' ? 'From how far you drive each day' : 'From how much fuel you buy'} right={<Icon name="chevron-right" />} onPress={() => setFuel(true)} /></Card>
  </Sheet>;
}
function FuelSheet({ vehicle: v, onClose, onBack }: { vehicle: Vehicle; onClose: () => void; onBack: () => void }) {
  const { data, update, today } = useGarage(), prices = useFuelPrices();
  const [spend, setSpend] = useState<Spend>({ amount: v.usage ? String(v.usage.spend ?? v.usage.daily) : '', per: v.usage?.per ?? 'day' }), [tried, setTried] = useState(false);
  const use = readSpend(spend, v.fuel, v.shape ?? guessShape(v.model), prices, data.fuelLogs.filter((l) => l.vehicleId === v.id));
  const save = () => {
    if (!use) return setTried(true);
    update((d) => patchVehicle(d, v.id, { usage: { ...use, from: { date: today, km: v.odometer }, guess: v.usage?.guess ?? false } }));
    doneFeedback(); onClose();
  };
  return <Sheet open title={v.fuel === 'Electric' ? 'Your daily distance' : 'Your fuel'} onClose={onClose} footer={<><Button title="Save" onPress={save} /><Button kind="secondary" title="Back" onPress={onBack} /></>}>
    <FuelUse value={spend} onChange={setSpend} fuel={v.fuel} error={tried ? spendError(spend, v.fuel) : null} />
    {use && v.fuel !== 'Electric' ? <T v="secondary">That is about {formatNumber(use.daily)} km a day. Your odometer goes up by that much from today.</T> : null}
  </Sheet>;
}
function VehiclesSheet({ onClose }: { onClose: () => void }) {
  const { data, update } = useGarage();
  const { colors } = useTheme();
  const [removing, setRemoving] = useState<Vehicle | null>(null);
  if (removing) return <Confirm open title={`Delete ${vehicleName(removing)}?`} body="Its service history, fuel logs and tasks will be deleted too. This can't be undone." action="Delete vehicle"
    onConfirm={() => { update((d) => removeVehicle(d, removing.id)); onClose(); }} onClose={() => setRemoving(null)} />;
  return <Sheet open title="Your vehicles" onClose={onClose} footer={<Button title="Add a vehicle" icon="plus" onPress={() => { onClose(); push('/vehicle/new'); }} />}>
    <Card flush>{data.vehicles.map((v, i) => <View key={v.id} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
      <View style={{ flex: 1 }}><Row first role="radio" state={{ checked: v.id === data.activeId }} title={vehicleName(v)} detail={`${v.nickname ? `${v.make} ${v.model} ${v.year}, ` : ''}${km(v.odometer)}`}
        left={<Icon name={v.id === data.activeId ? 'radiobox-marked' : 'radiobox-blank'} color={v.id === data.activeId ? colors.primary : colors.control} />}
        onPress={() => { update((d) => ({ ...d, activeId: v.id })); onClose(); }} /></View>
      <IconButton icon="pencil-outline" label={`Edit ${vehicleName(v)}`} onPress={() => { onClose(); push({ pathname: '/vehicle/[id]', params: { id: v.id } }); }} />
      <IconButton icon="trash-can-outline" label={`Delete ${vehicleName(v)}`} onPress={() => setRemoving(v)} />
    </View>)}</Card>
  </Sheet>;
}
const REMIND: { value: TaskReminder; label: string }[] = [{ value: 'day', label: 'On the day' }, { value: 'before', label: 'The day before' }, { value: 'none', label: 'No reminder' }];
function TaskSheet({ vehicle, task, onClose, onAccess, onDelete }: { vehicle: Vehicle; task?: Task; onDelete?: () => void; onClose: () => void; onAccess: (a: ReminderAccess | null) => void }) {
  const { update, today } = useGarage();
  const [title, setTitle] = useState(task?.title ?? '');
  const [due, setDue] = useState<ISODate | null>(task?.due ?? null);
  const [error, setError] = useState<string | null>(null);
  const [remind, setRemind] = useState<TaskReminder>(task?.remind ?? TASK_REMIND), [remindAt, setRemindAt] = useState(task?.remindAt ?? TASK_TIME);
  const going = taskReminder({ due, done: !!task?.done, remind, remindAt }, today, nowMinutes());
  const save = async () => {
    const bad = words(title, 'Enter what needs doing'); if (bad) return setError(bad);
    const next: Task = { id: task?.id ?? newId(), vehicleId: vehicle.id, title: cleanLine(title), due, done: !!task?.done, remind, remindAt };
    update((d) => ({ ...d, tasks: task ? d.tasks.map((t) => (t.id === task.id ? next : t)) : [...d.tasks, next] }));
    onClose();
    onAccess(going ? await requestReminders() : null);
  };
  return <Sheet open title={task ? 'Edit task' : 'Add a task'} onClose={onClose} footer={<><Button title="Save task" onPress={() => void save()} />{onDelete ? <Button kind="plain" title="Delete task" onPress={onDelete} /> : null}</>}>
    <Field label="Task" placeholder="Renew insurance" value={title} maxLength={120} onChangeText={(t) => { setTitle(t); setError(null); }} error={error} />
    <DateField label="Due date (optional)" value={due} onChange={setDue} today={today} future />
    {due ? <><Choice label="Remind me" options={REMIND} value={remind} onChange={setRemind} />
      {remind === 'none' ? null : <><TimeField label="What time?" value={remindAt} onChange={setRemindAt} />
        {task?.done ? <T v="secondary">This task is ticked off, so it won&apos;t remind you.</T> : going ? <T v="secondary">{`You'll get a notification on ${formatDate(going.date)} at ${formatTime(going.at)}.`}</T> : <Banner kind="warn" text="That time has already passed. Pick a later time, or another day." />}</>}</>
      : <T v="secondary">Add a due date to get a reminder.</T>}
  </Sheet>;
}

const HERO_CAR = 112;
/** The active vehicle, like the card at the top of a banking app. The car rolls in once. */
function Hero({ vehicle, onPick, onEdit }: { vehicle: Vehicle; onPick: () => void; onEdit: () => void }) {
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const car = Math.min(256, w - 90), about = [vehicle.nickname ? `${vehicle.make} ${vehicle.model}` : null, vehicle.year, vehicle.fuel.toLowerCase(), vehicle.transmission.toLowerCase()].filter(Boolean).join(', ');
  return <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ borderRadius: radius.hero, backgroundColor: colors.hero, overflow: 'hidden', padding: 22 }}>
    <Svg width="100%" height={128} viewBox="0 0 350 128" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: 0 }}><Path d="M0 128 C80 92 180 96 350 60 L350 0 L0 0 Z" fill="#FFFFFF" fillOpacity={0.06} /></Svg>
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${vehicleName(vehicle)}. Your vehicles`} accessibilityHint="Switch to another vehicle, or add one" onPress={onPick} style={({ pressed }) => ({ flex: 1, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><T v="headline" accessibilityRole="none" style={{ color: colors.onHero, flexShrink: 1 }}>{vehicle.nickname || `${vehicle.make} ${vehicle.model}`}</T><Icon name="chevron-down" size={28} color={colors.onHero} /></View>
        <T v="secondary" style={{ color: colors.heroMuted }}>{about}</T></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${vehicleName(vehicle)}`} onPress={onEdit} style={({ pressed }) => ({ minHeight: 44, marginTop: -6, marginRight: -8, paddingHorizontal: 14, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', opacity: pressed ? 0.6 : 1 })}>
        <Icon name="pencil-outline" size={18} color={colors.onHero} /><T v="label" style={{ color: colors.onHero }}>Edit</T></Pressable>
    </View>
    <View style={{ height: HERO_CAR, marginHorizontal: -22 }}>{w ? <DriveIn key={vehicle.id} w={w} top={(HERO_CAR - car * 0.3125) / 2 + 4} shape={vehicle.shape ?? 'sedan'} paint={paintHex(vehicle.paint)} carWidth={car} /> : null}</View>
    <T v="label" style={{ color: colors.heroMuted }}>Odometer</T>
    {w ? <Rolling key={vehicle.id} label="Odometer" value={formatNumber(vehicle.odometer)} unit="km" size={62} room={w - 44} color={colors.onHero} unitColor={colors.heroMuted} /> : null}
  </View>;
}
function Quick({ icon, title, label, main, onPress }: { icon: IconName; title: string; label: string; main?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: space.sm, opacity: pressed ? 0.6 : 1 })}>
    <IconTile name={icon} size={60} tint={main ? colors.primary : colors.sunken} color={main ? colors.onPrimary : colors.text} /><T v="caption" tone="text" center maxFontSizeMultiplier={1.2}>{title}</T></Pressable>;
}
export default function Garage() {
  const { phase, data, vehicle, states, today, damaged, saveFailed, update, setPrefs, retry } = useGarage(), auth = useAuth();
  const { colors } = useTheme();
  const [sheet, setSheet] = useState<'odometer' | 'vehicles' | 'task' | null>(null);
  const [task, setTask] = useState<Task | null>(null), [removing, setRemoving] = useState<Task | null>(null);
  const [access, setAccess] = useState<ReminderAccess | null>(null);
  const close = () => setSheet(null);
  const look = useStatusLook();
  const first = data.prefs.name.trim().split(/\s+/)[0];
  const header = <TabHeader title={first ? `Hello, ${first}` : 'Your garage'} right={<Avatar name={data.prefs.name} />} />;
  if (phase === 'loading') return <Screen tabs header={header}><Loading label="Loading your garage" /></Screen>;
  if (phase === 'ready' && !data.prefs.onboarded) return <Redirect href="/welcome" />;
  if (phase === 'ready' && !data.prefs.askedReminders && Platform.OS !== 'web') return <Redirect href="/reminders" />;
  if (phase === 'error') return <Screen tabs header={header}><Empty icon="database-alert-outline" title="Your garage didn't load" body="Nothing has been deleted. Try reading it again." action="Try again" onAction={retry} /></Screen>;
  const banners = <>
    {damaged ? <Banner kind="warn" text="Your saved data could not be read, so GREG started fresh. A copy of the old data is still on this phone." /> : null}
    {saveFailed ? <Banner kind="error" text="Your last change was not saved. Free up some storage, then try again." /> : null}
  </>;
  if (!vehicle) return <Screen tabs header={header}>{banners}
    <Empty icon="car-outline" art={<RoadScene height={150} shape="sedan" paint={paintHex('silver')} />} title="Add your vehicle" body="GREG tracks its service dates, estimates fuel for trips and tells you what needs attention." action="Add a vehicle" onAction={() => push('/vehicle/new')} />
  </Screen>;

  const attention = needsAttention(states), next = nextByDistance(states);
  const logs = data.fuelLogs.filter((l) => l.vehicleId === vehicle.id), trip = predictFuel(logs, 50), planned = upcomingTrips(data, vehicle.id, today)[0];
  const order = (t: Task) => (t.done ? '2' : t.due ? `0${t.due}` : '1');
  const tasks = data.tasks.filter((t) => t.vehicleId === vehicle.id).sort((a, b) => order(a).localeCompare(order(b)));
  const reminderLine = (t: Task) => { const r = taskReminder(t, today, nowMinutes()); return r ? `\nReminder ${r.date === t.due ? 'that day' : 'the day before'} at ${formatTime(r.at)}` : ''; };
  const noRecords = states.every((s) => s.status === 'no_record');
  return <Screen tabs header={header}>
    {banners}
    <Hero vehicle={vehicle} onPick={() => setSheet('vehicles')} onEdit={() => push({ pathname: '/vehicle/[id]', params: { id: vehicle.id } })} />
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      <Quick main icon="speedometer" title="Odometer" label="Update odometer" onPress={() => setSheet('odometer')} />
      {vehicle.fuel === 'Electric' ? null : <Quick icon="gas-station" title="Fuel" label="Plan or log fuel" onPress={() => router.navigate('/fuel')} />}
      <Quick icon="wrench" title="Service" label="Service dates" onPress={() => router.navigate('/vitals')} />
      <Quick icon="map-marker-radius" title="Mechanic" label="Find a mechanic" onPress={() => router.navigate({ pathname: '/map', params: { kind: 'mechanic' } })} />
    </View>
    {attention.length ? <Card flush title={`${attention.length} ${attention.length === 1 ? 'part needs' : 'parts need'} attention`}>
      {attention.slice(0, 5).map((s, i) => <Row key={s.part.key} first={i === 0} left={<IconTile name={PART_ICON[s.part.key]} tint={look(s.status).tint} />} title={s.part.label} detail={remainingText(s)} right={<StatusBadge status={s.status} />} onPress={() => router.navigate({ pathname: '/vitals', params: { part: s.part.key } })} />)}
      {attention.length > 5 ? <Row title={`See all ${attention.length}`} right={<Icon name="chevron-right" />} onPress={() => router.navigate('/vitals')} /> : null}
    </Card> : <Card flush>{noRecords ? <Row first left={<IconTile name="calendar-plus" />} title="Add your last service dates" detail="GREG needs them to work out what is due" right={<Icon name="chevron-right" />} onPress={() => router.navigate('/vitals')} />
      : <Row first left={<IconTile name="check" tint={look('good').tint} />} title="Nothing is due right now" detail={next ? `${next.part.label} is next, ${km(next.kmLeft!)} left` : undefined} />}</Card>}
    {vehicle.fuel === 'Electric' ? null : <Card flush><Row first left={<IconTile name={planned ? 'calendar-month-outline' : 'gas-station'} />} title={planned ? tripName(planned) : 'Planning a trip?'} detail={planned ? [countdown(planned.date, today), tripNeeds(data, planned)].filter(Boolean).join(', ') : trip ? `50 km needs about ${trip.litres.toFixed(2)} L` : fillUpsNeeded(logs.length)!} right={<Icon name="chevron-right" />} onPress={() => router.navigate('/fuel')} /></Card>}
    {auth.user?.guest && !data.prefs.emailLater ? <Card><T v="section">Keep your garage safe</T><T tone="textMuted">Add an email so you can get it back if you lose or change your phone. It&apos;s optional.</T>
      <Button kind="secondary" icon="email-outline" title="Add your email" onPress={() => push('/signup')} /><Button kind="plain" title="Not now" onPress={() => setPrefs({ emailLater: true })} /></Card> : null}
    <Card flush title="Your tasks" action={<Button kind="plain" title="Add" label="Add a task" onPress={() => setSheet('task')} style={{ minHeight: touch, paddingHorizontal: space.md, marginRight: -space.md }} />}>
      {tasks.map((t, i) => <CheckRow key={t.id} first={i === 0} title={t.title} checked={t.done} detail={t.due ? `${!t.done && t.due < today ? 'Was due' : 'Due'} ${formatDate(t.due)}${reminderLine(t)}` : undefined}
        onPress={() => update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) }))}
        right={<IconButton icon="pencil-outline" label={`Edit ${t.title}`} color={colors.textMuted} onPress={() => setTask(t)} />} />)}
      {!tasks.length ? <Row first title="No tasks yet" detail="Use tasks for things like insurance or roadworthy renewal" /> : null}
    </Card>
    <ReminderNote access={access} what="task" />
    {sheet === 'odometer' ? <OdometerSheet vehicle={vehicle} onClose={close} /> : null}
    {sheet === 'vehicles' ? <VehiclesSheet onClose={close} /> : null}
    {task ? <TaskSheet key={task.id} vehicle={vehicle} task={task} onClose={() => setTask(null)} onAccess={setAccess} onDelete={() => { setTask(null); setRemoving(task); }} /> : null}
    {removing ? <Confirm open title="Delete this task?" body={removing.title} action="Delete task" onClose={() => setRemoving(null)} onConfirm={() => { update((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== removing.id) })); setRemoving(null); }} /> : null}
    {sheet === 'task' ? <TaskSheet vehicle={vehicle} onClose={close} onAccess={setAccess} /> : null}
  </Screen>;
}
