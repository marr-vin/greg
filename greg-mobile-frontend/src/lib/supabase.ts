import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { vault } from './vault';
/** Android waits for ever on a dead connection. Giving up lets saving try again later, and lets people press the button again. */
export const inTime = (ms: number, go: typeof fetch = (...a) => fetch(...a)): typeof fetch => async (input, init) => {
  const stop = new AbortController(), outer = init?.signal, pass = () => stop.abort();
  const timer = setTimeout(pass, ms);
  if (outer?.aborted) pass(); else outer?.addEventListener?.('abort', pass);
  try { return await go(input, { ...init, signal: stop.signal }); }
  catch (e) { if (stop.signal.aborted && !outer?.aborted) throw new TypeError('Network request failed: timeout'); throw e; }
  finally { clearTimeout(timer); outer?.removeEventListener?.('abort', pass); }
};
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
/** null when the settings are missing. The old app stopped at launch in that case; this one runs without accounts. */
export const supabase: SupabaseClient | null = url && key && /^https:\/\//.test(url)
  ? createClient(url, key, { auth: { storage: vault, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }, global: { fetch: inTime(25000) } })
  : null;
