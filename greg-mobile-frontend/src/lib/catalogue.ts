import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import builtIn from '@/data/catalogue.json';
import { supabase } from './supabase';
/** Fuel, gearbox and engine are left out when they vary by version, so the owner is asked instead of GREG guessing. */
export type CatalogueCar = { make: string; model: string; tier: number; from?: number; to?: number; fuel?: string; transmission?: string; engine?: string };
const bundled: CatalogueCar[] = builtIn;
// v2: the full list. The copy saved by older versions only had 183 cars.
const KEY = 'greg.catalogue.v2', DAY = 86400000, PAGE = 1000;
type Saved = { at: number; cars: CatalogueCar[] };
type Line = { model: string; year_from: number | null; year_to: number | null; default_fuel_type: string | null; default_transmission: string | null; default_engine: string | null; ghana_tier: number | null; catalog_makes: { name: string } | null };

export async function fetchCatalogue(): Promise<CatalogueCar[] | null> {
  if (!supabase) return null;
  const lines: Line[] = [];
  // Supabase sends at most 1,000 rows at a time.
  for (let at = 0; ; at += PAGE) {
    const { data, error } = await supabase.from('catalog_models').select('model,year_from,year_to,default_fuel_type,default_transmission,default_engine,ghana_tier,catalog_makes(name)').order('id').range(at, at + PAGE - 1);
    if (error || !data) return null;
    lines.push(...(data as unknown as Line[]));
    if (data.length < PAGE) break;
  }
  if (!lines.length) return null;
  return lines.filter((r) => r.catalog_makes).map((r) => ({ make: r.catalog_makes!.name, model: r.model, tier: r.ghana_tier ?? 3, from: r.year_from ?? undefined, to: r.year_to ?? undefined, fuel: r.default_fuel_type ?? undefined, transmission: r.default_transmission ?? undefined, engine: r.default_engine ?? undefined }));
}
/** The list built into the app, replaced by the one in Supabase when there is a newer copy. Checked once a day. */
export function useCatalogue(): CatalogueCar[] {
  const [cars, setCars] = useState<CatalogueCar[]>(bundled);
  useEffect(() => {
    if (!supabase) return;
    let here = true;
    (async () => {
      const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Saved | null;
      if (saved?.cars?.length && here) setCars(saved.cars);
      if (saved && Date.now() - saved.at < DAY) return;
      const latest = await fetchCatalogue();
      if (!latest) return;
      if (here) setCars(latest);
      await AsyncStorage.setItem(KEY, JSON.stringify({ at: Date.now(), cars: latest } satisfies Saved));
    })().catch(() => {});
    return () => { here = false; };
  }, []);
  return cars;
}

/** Lower case, no accents, spaces or dashes: "crv" finds CR-V and "citroen" finds Citroën. */
const plain = (text: string) => text.normalize('NFD').toLowerCase().replace(/[^a-z0-9+#]/g, '');
export type CatalogueIndex = { car: CatalogueCar; make: string; model: string }[];
export const indexCatalogue = (cars: CatalogueCar[]): CatalogueIndex => cars
  .map((car) => ({ car, make: plain(car.make), model: plain(car.model) }))
  .sort((a, b) => a.car.tier - b.car.tier || `${a.car.make} ${a.car.model}`.localeCompare(`${b.car.make} ${b.car.model}`));
/** Names that start with the search come first, then the cars seen most in Ghana. */
export function searchCatalogue(index: CatalogueIndex, query: string): CatalogueCar[] {
  const q = plain(query), words = query.split(/\s+/).map(plain).filter(Boolean);
  if (!q) return [];
  const groups: CatalogueCar[][] = [[], [], []];
  for (const { car, make, model } of index) {
    const name = make + model;
    if (make === q || name === q || model === q) groups[0].push(car);
    else if (name.startsWith(q) || model.startsWith(q)) groups[1].push(car);
    else if (name.includes(q) || words.every((w) => name.includes(w))) groups[2].push(car);
  }
  return groups.flat();
}
