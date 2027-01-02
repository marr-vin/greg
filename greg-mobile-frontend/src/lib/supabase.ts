import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { vault } from './vault';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
/** null when the settings are missing. The old app stopped at launch in that case; this one runs without accounts. */
export const supabase: SupabaseClient | null = url && key && /^https:\/\//.test(url)
  ? createClient(url, key, { auth: { storage: vault, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } })
  : null;
