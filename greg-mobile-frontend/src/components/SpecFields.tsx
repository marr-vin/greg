import type { FuelType, Transmission } from '@/data/components';
import { cleanLine } from '@/lib/clean';
import { parseNumber } from '@/lib/format';
import type { Vehicle } from '@/lib/data';
import { guessShape, PAINTS, paintHex, SHAPES, type Paint, type Shape } from '@/lib/looks';
import * as check from '@/lib/validate';
import type { ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space, touch } from '@/theme/tokens';
import { RoadScene } from './RoadScene';
import { Choice, Field, Icon, T } from './ui';
export type Specs = { make: string; model: string; year: string; nickname: string; odometer: string; fuel: FuelType | null; engine: string; transmission: Transmission | null; paint: Paint; shape: Shape | null };
export const blankSpecs: Specs = { make: '', model: '', year: '', nickname: '', odometer: '', fuel: null, engine: '', transmission: null, paint: 'silver', shape: null };
export const specErrors = (s: Specs) => ({
  make: check.words(s.make, 'Enter the make'), model: check.words(s.model, 'Enter the model'), year: check.year(s.year), odometer: check.odometer(s.odometer),
  fuel: s.fuel ? null : 'Choose a fuel type', transmission: s.transmission ? null : 'Choose a transmission',
});
const NAMES: Record<keyof ReturnType<typeof specErrors>, string> = { make: 'make', model: 'model', year: 'year', odometer: 'odometer', fuel: 'fuel type', transmission: 'transmission' };
/** Says which fields stop the form, so the message by the button is never a riddle. Null when it can go on. */
export function stillToFix(errors: ReturnType<typeof specErrors>): string | null {
  const left = (Object.keys(NAMES) as (keyof typeof NAMES)[]).filter((k) => errors[k]).map((k) => NAMES[k]);
  return left.length ? `Still to fix: ${left.length > 1 ? `${left.slice(0, -1).join(', ')} and ${left.at(-1)}` : left[0]}` : null;
}
export const specsToVehicle = (s: Specs): Pick<Vehicle, 'make' | 'model' | 'year' | 'nickname' | 'odometer' | 'fuel' | 'engine' | 'transmission' | 'paint' | 'shape'> => ({
  make: cleanLine(s.make).slice(0, 40), model: cleanLine(s.model).slice(0, 40), year: parseNumber(s.year)!, nickname: cleanLine(s.nickname), odometer: Math.round(parseNumber(s.odometer)!), fuel: s.fuel!, engine: cleanLine(s.engine).slice(0, 40), transmission: s.transmission!, paint: s.paint, shape: s.shape ?? guessShape(s.model),
});
/** Two short fields side by side. They stack when the text is large. */
function Pair({ children }: { children: ReactNode[] }) {
  const stack = useWindowDimensions().fontScale > 1.25;
  return <View style={{ flexDirection: stack ? 'column' : 'row', gap: stack ? space.xl : space.md }}>{children.map((c, i) => <View key={i} style={stack ? null : { flex: 1 }}>{c}</View>)}</View>;
}
export function SpecFields({ value, onChange, errors, hint, noOdometer }: { value: Specs; onChange: (s: Specs) => void; errors: ReturnType<typeof specErrors> | null; hint?: string; /** Asked for later, in another way. */ noOdometer?: boolean }) {
  const set = <K extends keyof Specs>(k: K) => (x: Specs[K]) => onChange({ ...value, [k]: x });
  const { colors } = useTheme();
  const shape = value.shape ?? guessShape(value.model);
  return <>
    <View style={{ gap: space.md }}>
      <View style={{ borderRadius: radius.card, overflow: 'hidden' }}><RoadScene key={shape} height={150} shape={shape} paint={paintHex(value.paint)} carWidth={200} /></View>
      <T v="label">Colour</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{PAINTS.map((p) => { const on = p.value === value.paint;
        return <Pressable key={p.value} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={p.label} onPress={() => set('paint')(p.value)} style={{ width: '25%', minHeight: touch + space.lg, paddingVertical: space.xs, gap: space.xs, alignItems: 'center' }}>
          <View style={{ width: 34, height: 34, borderRadius: radius.full, backgroundColor: p.hex, borderWidth: on ? 3 : 1, borderColor: on ? colors.primary : colors.control, alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={18} color={['white', 'silver', 'gold', 'orange'].includes(p.value) ? '#0B1C2B' : '#FFFFFF'} /> : null}</View><T v="caption" tone={on ? 'text' : 'textMuted'}>{p.label}</T></Pressable>; })}</View>
      <Choice label="Shape" options={SHAPES} value={shape} onChange={set('shape')} />
    </View>
    {noOdometer ? null : <Field label="Odometer" unit="km" keyboardType="number-pad" value={value.odometer} onChangeText={set('odometer')} error={errors?.odometer} hint={hint} />}
    <Pair><Field label="Make" value={value.make} onChangeText={set('make')} error={errors?.make} maxLength={40} />
      <Field label="Model" value={value.model} onChangeText={set('model')} error={errors?.model} maxLength={40} /></Pair>
    <Pair><Field label="Year" keyboardType="number-pad" value={value.year} onChangeText={set('year')} error={errors?.year} maxLength={4} />
      <Field label="Engine (optional)" value={value.engine} onChangeText={set('engine')} placeholder="1.8L I4" maxLength={40} /></Pair>
    <Choice label="Fuel type" error={errors?.fuel} options={(['Petrol', 'Diesel', 'Hybrid', 'Electric'] as const).map((v) => ({ value: v, label: v }))} value={value.fuel} onChange={set('fuel')} />
    <Choice label="Transmission" error={errors?.transmission} options={(['Automatic', 'Manual'] as const).map((v) => ({ value: v, label: v }))} value={value.transmission} onChange={set('transmission')} />
    <Field label="Nickname (optional)" value={value.nickname} onChangeText={set('nickname')} maxLength={30} />
  </>;
}
