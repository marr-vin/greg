import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { DateField } from '@/components/DateField';
import { blankSpecs, specErrors, SpecFields, specsToVehicle, type Specs } from '@/components/SpecFields';
import { BackHeader, Banner, Button, Card, Chip, Chips, Choice, Field, Icon, IconTile, Row, Screen, Section, T, Toggle } from '@/components/ui';
import { indexCatalogue, searchCatalogue, useCatalogue } from '@/lib/catalogue';
import type { FuelType, Transmission } from '@/data/components';
import { addVehicle, visibleParts, type Habits, type ServiceRecord, type Vehicle } from '@/lib/data';
import { formatDate, type ISODate } from '@/lib/dates';
import { km, newId, parseNumber } from '@/lib/format';
import { decodeVin, type VinResult } from '@/lib/nhtsa';
import * as check from '@/lib/validate';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Step = 'pick' | 'specs' | 'habits' | 'history';
type Entry = { date: ISODate | null; reading: string };
const PREVIOUS: Record<Step, Step | null> = { pick: null, specs: 'pick', habits: 'specs', history: 'habits' };
/** The presets the web app offered, in its order. */
const QUICK = ['Toyota Corolla', 'Honda Civic', 'Nissan Altima', 'Ford Focus', 'Hyundai Elantra', 'Kia Sportage', 'Mazda CX-5', 'Land Rover Range Rover Sport', 'Suzuki Swift', 'Suzuki Vitara', 'Suzuki Jimny'];

export default function NewVehicle() {
  const { today, update } = useGarage(), { colors } = useTheme();
  const [step, setStep] = useState<Step>('pick'), [tried, setTried] = useState(false);
  const [specs, setSpecs] = useState<Specs>(blankSpecs);
  const [daily, setDaily] = useState(''), [habits, setHabits] = useState<Omit<Habits, 'dailyKm'>>({ environment: 'mixed', daysPerWeek: 7, heavyTraffic: false, heavyLoads: false, roughRoads: false });
  const [entries, setEntries] = useState<Record<string, Entry>>({}), [openPart, setOpenPart] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const go = (s: Step) => { setTried(false); setStep(s); };
  const start = (s: Partial<Specs>) => { setSpecs({ ...blankSpecs, ...s }); go('specs'); };
  const errors = specErrors(specs), odometer = parseNumber(specs.odometer) ?? 0;
  const dailyError = check.zeroOrMore(daily, 'the distance', check.MAX.dailyKm);
  const parts = useMemo(() => (specs.fuel ? visibleParts({ fuel: specs.fuel, restored: [] }) : []), [specs.fuel]);
  const entryError = (key: string): string | null => {
    const e = entries[key];
    if (!e || (!e.date && !e.reading.trim())) return null;
    if (!e.date) return 'Add the date too, or clear the reading';
    const wrong = check.pastDate(e.date, today, parseNumber(specs.year));
    if (wrong) return wrong;
    if (!e.reading.trim()) return null;
    return check.odometer(e.reading) ?? (parseNumber(e.reading)! > odometer ? `That is above your odometer (${km(odometer)})` : null);
  };
  const filled = parts.filter((p) => entries[p.key]?.date), bad = parts.filter((p) => entryError(p.key));

  const save = (withHistory: boolean) => {
    if (withHistory && bad.length) { setTried(true); setOpenPart(bad[0].key); return; }
    setSaving(true);
    const id = newId();
    const vehicle: Vehicle = { id, ...specsToVehicle(specs), habits: { ...habits, dailyKm: parseNumber(daily)! }, restored: [], intervals: {}, createdAt: new Date().toISOString() };
    // Skipping leaves every part with no record. The old app marked them all as serviced today.
    const services: ServiceRecord[] = withHistory ? filled.map((p) => { const e = entries[p.key], n = parseNumber(e.reading); return { id: newId(), vehicleId: id, part: p.key, date: e.date!, odometer: n === null ? null : Math.round(n), notes: '' }; }) : [];
    update((d) => addVehicle(d, vehicle, services));
    router.dismissTo('/');
  };
  const previous = PREVIOUS[step];
  const header = <BackHeader title={{ pick: 'Add a vehicle', specs: 'Specifications', habits: 'Driving habits', history: 'Service history' }[step]} onBack={previous ? () => go(previous) : undefined} />;
  if (step === 'pick') return <Pick header={header} onStart={start} />;
  const at = step === 'specs' ? 1 : step === 'habits' ? 2 : 3;
  const count = <View style={{ gap: space.sm }}><View style={{ flexDirection: 'row', gap: 6 }}>{[1, 2, 3].map((n) => <View key={n} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n <= at ? colors.accent : colors.rail === colors.canvas ? colors.sunken : colors.rail }} />)}</View>
    <T v="secondary">Step {at} of 3: {{ specs: specs.make ? `${specs.make} ${specs.model}` : 'your car', habits: 'how you drive', history: 'last services' }[step]}</T></View>;
  if (step === 'specs') return <Screen key="specs" header={header} footer={<>{tried && Object.values(errors).some(Boolean) ? <T v="secondary" tone="dangerText">Check the fields marked above.</T> : null}<Button title="Continue" onPress={() => (Object.values(errors).some(Boolean) ? setTried(true) : go('habits'))} /></>}>
    {count}<SpecFields value={specs} onChange={setSpecs} errors={tried ? errors : null} />
  </Screen>;
  if (step === 'habits') return <Screen key="habits" header={header} footer={<Button title="Continue" onPress={() => (dailyError ? setTried(true) : go('history'))} />}>
    {count}
    <Field label="Distance on a normal day" unit="km" keyboardType="decimal-pad" value={daily} onChangeText={setDaily} error={tried ? dailyError : null} />
    <Choice label="Where you mostly drive" value={habits.environment} onChange={(environment) => setHabits({ ...habits, environment })} options={[{ value: 'city', label: 'City' }, { value: 'highway', label: 'Highway' }, { value: 'mixed', label: 'Mixed' }]} />
    <Choice label="Days you drive each week" value={habits.daysPerWeek} onChange={(daysPerWeek) => setHabits({ ...habits, daysPerWeek })} options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: String(n) }))} />
    <Card flush>{([['heavyTraffic', 'Heavy traffic'], ['heavyLoads', 'Heavy loads'], ['roughRoads', 'Rough or dusty roads']] as const).map(([k, title], i) => <Row key={k} first={i === 0} title={title} right={<Toggle label={title} value={habits[k]} onChange={(v) => setHabits({ ...habits, [k]: v })} />} />)}</Card>
    <Banner text="These are saved with your vehicle. They don't change its service dates yet." />
  </Screen>;
  return <Screen key="history" header={header} footer={<><Button title={filled.length ? `Save vehicle and ${filled.length} ${filled.length === 1 ? 'date' : 'dates'}` : 'Save vehicle'} disabled={!filled.length && !bad.length} busy={saving} onPress={() => save(true)} /><Button kind="secondary" title="Skip for now" disabled={saving} onPress={() => save(false)} /></>}>
    <View style={{ gap: space.sm }}>{count}<T>When was each part last serviced? Fill in what you know. Anything you leave out shows as No record.</T></View>
    <Card flush>{parts.map((p, i) => { const e = entries[p.key] ?? { date: null, reading: '' }, open = openPart === p.key, problem = entryError(p.key);
      const set = (patch: Partial<Entry>) => setEntries((all) => ({ ...all, [p.key]: { ...e, ...patch } }));
      return <View key={p.key}>
        <Row first={i === 0} title={p.label} detail={e.date ? `${formatDate(e.date)}${parseNumber(e.reading) !== null ? ` at ${km(parseNumber(e.reading)!)}` : ''}` : undefined} right={<Icon name={open ? 'chevron-up' : e.date ? 'check-circle-outline' : 'plus'} />} state={{ expanded: open }} onPress={() => setOpenPart(open ? null : p.key)} />
        {open ? <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md }}><DateField label="Service date" value={e.date} onChange={(date) => set({ date })} today={today} />
          <Field label="Odometer then (optional)" unit="km" keyboardType="number-pad" value={e.reading} onChangeText={(reading) => set({ reading })} error={tried || (problem && e.date) ? problem : null} /></View> : null}
      </View>; })}</Card>
  </Screen>;
}
/** More rows than this make the list slow to scroll on older phones. */
const SHOWN = 150;
function Pick({ header, onStart }: { header: React.ReactNode; onStart: (s: Partial<Specs>) => void }) {
  const [query, setQuery] = useState(''), [vin, setVin] = useState(''), [byVin, setByVin] = useState(false), [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [result, setResult] = useState<VinResult | null>(null);
  const [allMakes, setAllMakes] = useState(false);
  const q = query.trim();
  const catalogue = useCatalogue();
  const index = useMemo(() => indexCatalogue(catalogue), [catalogue]);
  // The makes seen most in Ghana first. The rest, over 100, open with one tap.
  const makes = useMemo(() => [...new Set(catalogue.filter((c) => allMakes || c.tier === 1).map((c) => c.make))].sort((a, b) => a.localeCompare(b)), [catalogue, allMakes]);
  const found = useMemo(() => (q ? searchCatalogue(index, q) : QUICK.flatMap((name) => catalogue.filter((c) => `${c.make} ${c.model}` === name))), [q, index, catalogue]);
  const decode = async () => {
    const problem = check.vin(vin);
    setError(problem); setResult(null);
    if (problem) return;
    setBusy(true); setResult(await decodeVin(vin)); setBusy(false);
  };
  const manual = () => onStart({});
  if (byVin) return <Screen header={header}>
    <Field label="VIN" value={vin} onChangeText={(t) => { setVin(t.toUpperCase()); setError(null); setResult(null); }} autoCapitalize="characters" autoCorrect={false} maxLength={17} error={error} editable={!busy} hint="Look on the dashboard by the windshield, or on your registration papers." />
    {result?.ok ? <Card><T v="section">{result.vehicle.make} {result.vehicle.model} {result.vehicle.year ?? ''}</T><T v="secondary">{[result.vehicle.engine, result.vehicle.fuel, result.vehicle.transmission].filter(Boolean).join(', ') || 'You can add the rest in the next step.'}</T>
      <Button title="Use this vehicle" onPress={() => { const v = result.vehicle; onStart({ make: v.make, model: v.model, year: v.year ? String(v.year) : '', engine: v.engine, fuel: v.fuel, transmission: v.transmission }); }} /></Card>
      : <><Button title={busy ? 'Looking it up' : 'Look up VIN'} busy={busy} onPress={() => void decode()} />
        {result ? <Card><T v="section">{result.reason === 'not_found' ? "We couldn't match that VIN" : "The VIN service isn't responding"}</T><T tone="textMuted">{result.reason === 'not_found' ? 'The service covers vehicles sold in the US best. Check the VIN, or enter the details yourself.' : 'Check your connection and try again, or enter the details yourself.'}</T><Button kind="secondary" title="Enter details myself" onPress={manual} /></Card> : null}</>}
    <Button kind="plain" title="Search by make and model instead" onPress={() => setByVin(false)} />
  </Screen>;
  return <Screen header={header}>
    <View style={{ gap: space.lg }}><Field label="Search make or model" placeholder="Toyota Corolla" value={query} maxLength={60} onChangeText={setQuery} autoCorrect={false} left={<Icon name="magnify" />} />
      <Card flush><Row first title="Use a VIN" left={<IconTile name="barcode" />} right={<Icon name="chevron-right" />} onPress={() => setByVin(true)} /><Row title="Enter details myself" left={<IconTile name="pencil-outline" />} right={<Icon name="chevron-right" />} onPress={manual} /></Card></View>
    {found.length ? <Card flush title={q ? `Matches (${found.length})` : 'Quick picks'}>{found.slice(0, SHOWN).map((c, i) => <Row key={`${c.make} ${c.model}`} first={i === 0} title={`${c.make} ${c.model}`} detail={[c.engine, c.fuel?.toLowerCase(), c.transmission?.toLowerCase()].filter(Boolean).join(', ') || undefined} right={<Icon name="chevron-right" />}
        onPress={() => onStart({ make: c.make, model: c.model, engine: c.engine ?? '', fuel: (c.fuel as FuelType | undefined) ?? null, transmission: (c.transmission as Transmission | undefined) ?? null })} />)}
      {found.length > SHOWN ? <Row title="Type more to narrow it down" detail={`Showing the first ${SHOWN} of ${found.length}`} /> : null}</Card>
      : <T tone="textMuted">{`"${query.trim()}" isn't in the list. You can enter the details yourself.`}</T>}
    {q ? null : <Section title="Browse by make"><Chips>{makes.map((m) => <Chip key={m} label={m} onPress={() => setQuery(m)} />)}</Chips>
      {allMakes ? null : <Button kind="plain" title="Show all makes" onPress={() => setAllMakes(true)} />}</Section>}
  </Screen>;
}
