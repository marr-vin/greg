import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import bundled from '@/data/catalogue.json';
import { supabase } from './supabase';
export type CatalogueCar = { make: string; model: string; from: number; to: number; fuel: string; transmission: string; engine: string; tier: number };
const KEY = 'greg.catalogue.v1', DAY = 86400000;
type Saved = { at: number; cars: CatalogueCar[] };
type Line = { model: string; year_from: number | null; year_to: number | null; default_fuel_type: string | null; default_transmission: string | null; default_engine: string | null; ghana_tier: number | null; catalog_makes: { name: string } | null };

export async function fetchCatalogue(): Promise<CatalogueCar[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('catalog_models').select('model,year_from,year_to,default_fuel_type,default_transmission,default_engine,ghana_tier,catalog_makes(name)').order('model').limit(1000);
  if (error || !data?.length) return null;
  return (data as unknown as Line[]).filter((r) => r.catalog_makes).map((r) => ({ make: r.catalog_makes!.name, model: r.model, from: r.year_from ?? 0, to: r.year_to ?? 0, fuel: r.default_fuel_type ?? 'Petrol', transmission: r.default_transmission ?? 'Automatic', engine: r.default_engine ?? '', tier: r.ghana_tier ?? 9 }));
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
