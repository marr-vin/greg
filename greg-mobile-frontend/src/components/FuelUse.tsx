import type { FuelType } from '@/data/components';
import { parseNumber } from '@/lib/format';
import type { FuelLog } from '@/lib/fuel';
import type { Shape } from '@/lib/looks';
import { kmPerDay, type FuelPrices, type Per, type Usage } from '@/lib/usage';
import * as check from '@/lib/validate';
import { Choice, Field, T } from './ui';
export type Spend = { amount: string; per: Per };
/** The one question GREG needs: cedis on fuel, or the distance itself for an electric car. */
export const spendError = (s: Spend, fuel: FuelType) => fuel === 'Electric' ? check.positive(s.amount, 'the distance', check.MAX.dailyKm)
  : check.positive(s.amount, 'the amount', s.per === 'week' ? check.MAX.cedis * 7 : check.MAX.cedis);
export function readSpend(s: Spend, fuel: FuelType, shape: Shape, prices: FuelPrices, logs?: FuelLog[]): Pick<Usage, 'spend' | 'per' | 'daily'> | null {
  const n = parseNumber(s.amount);
  if (n === null || spendError(s, fuel)) return null;
  return fuel === 'Electric' ? { spend: null, per: 'day', daily: n } : { spend: n, per: s.per, daily: kmPerDay(n, s.per, fuel, shape, prices, logs) };
}
export function FuelUse({ value, onChange, fuel, error }: { value: Spend; onChange: (s: Spend) => void; fuel: FuelType; error: string | null }) {
  const set = (amount: string) => onChange({ ...value, amount });
  if (fuel === 'Electric') return <Field label="How far do you drive on a normal day?" unit="km" keyboardType="decimal-pad" value={value.amount} onChangeText={set} error={error} />;
  return <>
    <Field label={`How much fuel do you buy a ${value.per}?`} left={<T v="strong">GH₵</T>} keyboardType="decimal-pad" value={value.amount} onChangeText={set} error={error} />
    <Choice label="I buy fuel by the" value={value.per} onChange={(per) => onChange({ ...value, per })} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} />
  </>;
}
