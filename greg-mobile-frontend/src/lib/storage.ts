import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyData, parseData, type AppData } from './data';
const KEY = 'greg.data.v1';
const DAMAGED = 'greg.data.damaged';
/**
 * The only file that knows where data lives. To sync with Supabase later,
 * replace these two functions; no screen needs to change.
 */
export async function loadData(): Promise<{ data: AppData; damaged: boolean }> {
  const text = await AsyncStorage.getItem(KEY);
  if (text === null) return { data: emptyData(), damaged: false };
  try { return { data: parseData(text), damaged: false }; }
  catch {
    await AsyncStorage.setItem(DAMAGED, text); // keep it, in case it can be repaired
    return { data: emptyData(), damaged: true };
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
