import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { PRICES, type FuelPrices } from './usage';
const KEY = 'greg.fuelprices.v1', DAY = 86_400_000;
/** Prices outside this are a typing slip in the table, not a price. */
const real = (n: unknown) => { const p = Number(n); return p >= 1 && p <= 500 ? p : null; };
export async function fetchPrices(): Promise<FuelPrices | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('fuel_prices').select('fuel,cedis_per_litre');
  if (error || !data) return null;
  const price = (fuel: string) => real((data as { fuel: string; cedis_per_litre: number }[]).find((r) => r.fuel === fuel)?.cedis_per_litre);
  const Petrol = price('Petrol'), Diesel = price('Diesel');
  return Petrol && Diesel ? { Petrol, Diesel } : null;
}
/** The latest prices, checked once a day. Starts with the ones built into the app, so it works with no signal. */
export function useFuelPrices(): FuelPrices {
  const [prices, setPrices] = useState(PRICES);
  useEffect(() => {
    let here = true;
    (async () => {
      const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as { at: number; prices: FuelPrices } | null;
      if (saved && here) setPrices(saved.prices);
      if (saved && Date.now() - saved.at < DAY) return;
      const latest = await fetchPrices();
      if (!latest) return;
      if (here) setPrices(latest);
      await AsyncStorage.setItem(KEY, JSON.stringify({ at: Date.now(), prices: latest }));
    })().catch(() => {});
    return () => { here = false; };
  }, []);
  return prices;
}
