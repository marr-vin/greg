import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { DateField } from '@/components/DateField';
import { FuelUse, readSpend, spendError, type Spend } from '@/components/FuelUse';
import { blankSpecs, specErrors, SpecFields, specsToVehicle, stillToFix, type Specs } from '@/components/SpecFields';
import { BackHeader, Button, Card, Chip, Chips, Choice, Field, Icon, IconTile, Row, Screen, Section, T } from '@/components/ui';
import { indexCatalogue, searchCatalogue, useCatalogue } from '@/lib/catalogue';
import type { FuelType, Transmission } from '@/data/components';
import { addVehicle, visibleParts, type ServiceRecord, type Vehicle } from '@/lib/data';
import { useFuelPrices } from '@/lib/fuelPrices';
import { guessShape } from '@/lib/looks';
import { drivenIn, odometerOn } from '@/lib/usage';
import { formatDate, type ISODate } from '@/lib/dates';
import { formatNumber, km, newId, parseNumber } from '@/lib/format';
import { decodeVin, type VinResult } from '@/lib/nhtsa';
import * as check from '@/lib/validate';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Step = 'pick' | 'specs' | 'habits' | 'history';
/** How long they have had the car. */
type Had = { count: string; unit: 'years' | 'months' };
const PREVIOUS: Record<Step, Step | null> = { pick: null, specs: 'pick', habits: 'specs', history: 'habits' };
/** The presets the web app offered, in its order. */
const QUICK = ['Toyota Corolla', 'Honda Civic', 'Nissan Altima', 'Ford Focus', 'Hyundai Elantra', 'Kia Sportage', 'Mazda CX-5', 'Land Rover Range Rover Sport', 'Suzuki Swift', 'Suzuki Vitara', 'Suzuki Jimny'];

export default function NewVehicle() {
  const { today, update } = useGarage(), { colors } = useTheme();
  const [step, setStep] = useState<Step>('pick'), [refused, setRefused] = useState(0), tried = refused > 0, refuse = () => setRefused((n) => n + 1);
  const [specs, setSpecs] = useState<Specs>(blankSpecs);
  const [spend, setSpend] = useState<Spend>({ amount: '', per: 'day' }), [had, setHad] = useState<Had>({ count: '', unit: 'years' }), [known, setKnown] = useState(false), prices = useFuelPrices();
  const [entries, setEntries] = useState<Record<string, ISODate | null>>({}), [openPart, setOpenPart] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const go = (s: Step) => { setRefused(0); setStep(s); };
  const start = (s: Partial<Specs>) => { setSpecs({ ...blankSpecs, ...s }); go('specs'); };
  const errors = { ...specErrors(specs), odometer: null }, fuel = specs.fuel ?? 'Petrol', made = parseNumber(specs.year);
  const left = stillToFix(errors);
  // The odometer comes from fuel and time, or from the dashboard if they know it.
  const use = readSpend(spend, fuel, specs.shape ?? guessShape(specs.model), prices), months = (parseNumber(had.count) ?? 0) * (had.unit === 'years' ? 12 : 1);
  const hadError = check.positive(had.count, 'the time') ?? (made && months > (Number(today.slice(0, 4)) - made + 2) * 12 ? `That is longer ago than your ${made} vehicle was made` : null);
  const readingError = check.odometer(specs.odometer), useError = spendError(spend, fuel) ?? (known ? readingError : hadError);
  const reading = !use ? null : known ? (readingError ? null : Math.round(parseNumber(specs.odometer)!)) : hadError ? null : drivenIn(months, use.daily);
  const counted = use && reading !== null ? { odometer: reading, usage: { ...use, from: { date: today, km: reading }, guess: !known } } : null;
  const parts = useMemo(() => (specs.fuel ? visibleParts({ fuel: specs.fuel, restored: [] }) : []), [specs.fuel]);
  const entryError = (key: string): string | null => (entries[key] ? check.pastDate(entries[key], today, made) : null);
  const filled = parts.filter((p) => entries[p.key]), bad = parts.filter((p) => entryError(p.key));

  const save = (withHistory: boolean) => {
    if (withHistory && bad.length) { setOpenPart(bad[0].key); refuse(); return; }
    if (!counted) return go('habits');
    setSaving(true);
    const id = newId();
    const vehicle: Vehicle = { id, ...specsToVehicle(specs), ...counted, habits: null, restored: [], intervals: {}, createdAt: new Date().toISOString() };
    // Skipping leaves every part with no record. The old app marked them all as serviced today.
    const services: ServiceRecord[] = withHistory ? filled.map((p) => ({ id: newId(), vehicleId: id, part: p.key, date: entries[p.key]!, odometer: odometerOn(counted, entries[p.key]!), notes: '' })) : [];
    update((d) => addVehicle(d, vehicle, services));
    router.dismissTo('/');
  };
  const previous = PREVIOUS[step];
  const header = <BackHeader title={{ pick: 'Add a vehicle', specs: 'Specifications', habits: fuel === 'Electric' ? 'Your driving' : 'Your fuel', history: 'Service history' }[step]} onBack={previous ? () => go(previous) : undefined} />;
  if (step === 'pick') return <Pick header={header} onStart={start} />;
  const at = step === 'specs' ? 1 : step === 'habits' ? 2 : 3;
  const count = <View style={{ gap: space.sm }}><View style={{ flexDirection: 'row', gap: 6 }}>{[1, 2, 3].map((n) => <View key={n} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n <= at ? colors.accent : colors.rail === colors.canvas ? colors.sunken : colors.rail }} />)}</View>
    <T v="secondary">Step {at} of 3: {{ specs: specs.make ? `${specs.make} ${specs.model}` : 'your car', habits: fuel === 'Electric' ? 'how you drive' : 'your fuel', history: 'last services' }[step]}</T></View>;
  if (step === 'specs') return <Screen key="specs" refused={refused} header={header} footer={<>{tried && left ? <T v="secondary" tone="dangerText">{left}</T> : null}<Button title="Continue" onPress={() => (left ? refuse() : go('habits'))} /></>}>
    {count}<SpecFields noOdometer value={specs} onChange={setSpecs} errors={tried ? errors : null} />
  </Screen>;
  if (step === 'habits') return <Screen key="habits" refused={refused} header={header} footer={<Button title="Continue" onPress={() => (useError ? refuse() : go('history'))} />}>
    {count}
    <FuelUse value={spend} onChange={setSpend} fuel={fuel} error={tried ? spendError(spend, fuel) : null} />
    {known ? <Field label="Odometer on your dashboard" unit="km" keyboardType="number-pad" value={specs.odometer} onChangeText={(odometer) => setSpecs({ ...specs, odometer })} error={tried ? readingError : null} />
      : <><Field label="How long have you used this car?" keyboardType="decimal-pad" value={had.count} onChangeText={(text) => setHad({ ...had, count: text })} error={tried ? hadError : null} />
        <Choice label="Count it in" value={had.unit} onChange={(unit) => setHad({ ...had, unit })} options={[{ value: 'years', label: 'Years' }, { value: 'months', label: 'Months' }]} /></>}
    {counted ? <Card><T v="label" tone="textMuted">Odometer</T><T v="headline" tabular>{km(counted.odometer)}</T><T v="secondary">GREG adds about {formatNumber(counted.usage.daily)} km a day, so you don&apos;t have to.</T></Card> : null}
    <Button kind="plain" title={known ? "I don't know my odometer" : 'I know my odometer'} onPress={() => { setRefused(0); setKnown(!known); }} />
  </Screen>;
  return <Screen key="history" refused={refused} header={header} footer={<><Button title={filled.length ? `Save vehicle and ${filled.length} ${filled.length === 1 ? 'date' : 'dates'}` : 'Save vehicle'} disabled={!filled.length && !bad.length} busy={saving} onPress={() => save(true)} /><Button kind="secondary" title="Skip for now" disabled={saving} onPress={() => save(false)} /></>}>
    <View style={{ gap: space.sm }}>{count}<T>When was each part last serviced? Fill in what you know. Anything you leave out shows as No record.</T></View>
    <Card flush>{parts.map((p, i) => { const date = entries[p.key] ?? null, open = openPart === p.key;
      return <View key={p.key}>
        <Row first={i === 0} title={p.label} detail={date ? formatDate(date) : undefined} right={<Icon name={open ? 'chevron-up' : date ? 'check-circle-outline' : 'plus'} />} state={{ expanded: open }} onPress={() => setOpenPart(open ? null : p.key)} />
        {open ? <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}><DateField label="Service date" value={date} onChange={(d) => setEntries((all) => ({ ...all, [p.key]: d }))} today={today} error={entryError(p.key)} /></View> : null}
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
