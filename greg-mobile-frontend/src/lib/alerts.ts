import { ADVICE, type Level } from '@/data/advice';
import { CONDITIONS, DIESEL_OIL, type ConditionOption, type FuelType } from '@/data/components';
import type { AppData } from './data';
import type { ISODate } from './dates';

/** Signs the owner has ticked for one part. */
export type Noticed = { ids: string[]; date: ISODate };
export type PartAlert = { level: Level; /** Short names, most urgent first. */ reasons: string[]; /** What to do about them, without repeats. */ acts: string[] };

/** The meaning of a picture for this car. */
export function pictureMeaning(part: string, option: ConditionOption, fuel: FuelType): ConditionOption {
  return part === 'engine_oil' && option.value === '3' && fuel === 'Diesel' ? { ...option, ...DIESEL_OIL } : option;
}
/** Turns what the owner reported into one alert. Anything reported before the last service is history. */
export function partAlert(d: AppData, v: { id: string; fuel: FuelType }, part: string, lastService: ISODate | null): PartAlert | null {
  const fresh = (x: { date: ISODate } | undefined) => !!x && (!lastService || x.date >= lastService);
  const picked = d.conditions[v.id]?.[part], noticed = d.signs[v.id]?.[part], advice = ADVICE[part];
  const found: { level: Level; reason: string; act: string }[] = [];
  const option = fresh(picked) ? CONDITIONS[part]?.options.find((o) => o.value === picked.value) : undefined;
  if (option) { const m = pictureMeaning(part, option, v.fuel); if (m.level !== 'ok') found.push({ level: m.level, reason: m.reason ?? m.label, act: m.says }); }
  if (advice && fresh(noticed)) for (const s of advice.signs) if (noticed.ids.includes(s.id)) found.push({ level: s.level, reason: s.title, act: s.act ?? advice.fix[s.level] });
  if (!found.length) return null;
  const level: Level = found.some((f) => f.level === 'now') ? 'now' : 'soon';
  found.sort((a, b) => Number(b.level === 'now') - Number(a.level === 'now'));
  return { level, reasons: found.map((f) => f.reason), acts: [...new Set(found.filter((f) => f.level === level).map((f) => f.act))] };
}
export function toggleSign(d: AppData, vehicleId: string, part: string, id: string, today: ISODate): AppData {
  const mine = d.signs[vehicleId] ?? {}, ids = mine[part]?.ids ?? [];
  const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
  const { [part]: _old, ...others } = mine;
  return { ...d, signs: { ...d.signs, [vehicleId]: next.length ? { ...others, [part]: { ids: next, date: today } } : others } };
}
/** A service deals with whatever was reported up to that day. */
export function clearReports(d: AppData, vehicleId: string, part: string, serviceDate: ISODate): AppData {
  const drop = <V extends { date: ISODate }>(all: Record<string, Record<string, V>>) => {
    const mine = all[vehicleId];
    if (!mine?.[part] || mine[part].date > serviceDate) return all;
    const { [part]: _done, ...others } = mine;
    return { ...all, [vehicleId]: others };
  };
  return { ...d, conditions: drop(d.conditions), signs: drop(d.signs) };
}
