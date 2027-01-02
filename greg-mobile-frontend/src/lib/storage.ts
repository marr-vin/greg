import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyData, parseData, type AppData } from './data';
import { forgetPlaces } from './places';
const KEY = 'greg.data.v1';
const DAMAGED = 'greg.data.damaged', ASIDE = 'greg.data.account.';
/** Where a garage is put aside when someone else logs in on this phone. */
export const asideKey = (userId: string) => ASIDE + userId;
/** Removes everything personal that is kept besides the garage itself, so nothing stays behind for the next person. */
export async function clearCopies(): Promise<void> {
  try { await AsyncStorage.multiRemove([DAMAGED, ...(await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(ASIDE))]); } catch { /* The garage itself is already cleared. */ }
  await forgetPlaces();
}
/**
 * The phone's own copy, which every screen works from. SyncProvider keeps it in step with Supabase.
 */
export async function loadData(): Promise<{ data: AppData; damaged: boolean; /** Nothing usable was saved here. */ fresh: boolean }> {
  const text = await AsyncStorage.getItem(KEY);
  if (text === null) return { data: emptyData(), damaged: false, fresh: true };
  try { return { data: parseData(text), damaged: false, fresh: false }; }
  catch {
    await AsyncStorage.setItem(DAMAGED, text); // keep it, in case it can be repaired
    return { data: emptyData(), damaged: true, fresh: true };
  }
}
let queue: Promise<unknown> = Promise.resolve();
/** Writes run one after another, so an older save can never overwrite a newer one. */
export function saveData(data: AppData): Promise<void> {
  const text = JSON.stringify(data);
  const run = queue.then(() => AsyncStorage.setItem(KEY, text));
  queue = run.catch(() => {});
  return run;
}
