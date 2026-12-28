import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { supabase } from '@/lib/supabase';
type Result = { error: string | null; needsCode?: boolean };
type Auth = {
  available: boolean; email: string | null;
  signUp: (name: string, email: string, password: string) => Promise<Result>;
  logIn: (email: string, password: string) => Promise<Result>;
  verify: (email: string, code: string) => Promise<Result>;
  resend: (email: string) => Promise<Result>;
  sendReset: (email: string) => Promise<Result>;
  finishReset: (email: string, code: string, password: string) => Promise<Result>;
  logOut: () => Promise<void>;
};
const OFF: Result = { error: 'Accounts are not connected in this build.' };
export function friendlyError(message: string): string {
  if (/network|fetch|timeout/i.test(message)) return "Can't reach the server. Check your connection and try again.";
  if (/invalid login/i.test(message)) return 'That email and password do not match.';
  if (/already registered/i.test(message)) return 'That email already has an account. Log in instead.';
  if (/expired|invalid.*(token|otp)|(token|otp).*invalid/i.test(message)) return 'That code is wrong or has expired. Send a new one.';
  if (/rate limit|too many|security purposes/i.test(message)) return 'Too many tries. Wait a minute, then try again.';
  if (/not confirmed/i.test(message)) return 'This email is not verified yet.';
  return message;
}
async function run(call: () => Promise<{ error: { message: string } | null }>): Promise<Result> {
  try { const { error } = await call(); return { error: error ? friendlyError(error.message) : null }; }
  catch (e) { return { error: friendlyError(e instanceof Error ? e.message : 'network') }; }
}
const Context = createContext<Auth | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const { data } = client.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? null));
    const app = AppState.addEventListener('change', (s) => (s === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh()));
    return () => { data.subscription.unsubscribe(); app.remove(); };
  }, []);
  const value = useMemo<Auth>(() => {
    const auth = supabase?.auth;
    return {
      available: !!auth, email,
      signUp: async (name, address, password) => {
        if (!auth) return OFF;
        let needsCode = false;
        const r = await run(async () => {
          const res = await auth.signUp({ email: address, password, options: { data: { display_name: name } } });
          needsCode = !res.error && !res.data.session;
          return res;
        });
        return { ...r, needsCode };
      },
      logIn: async (address, password) => {
        if (!auth) return OFF;
        const r = await run(() => auth.signInWithPassword({ email: address, password }));
        return { ...r, needsCode: r.error === friendlyError('not confirmed') };
      },
      verify: async (address, code) => (auth ? run(() => auth.verifyOtp({ email: address, token: code, type: 'signup' })) : OFF),
      resend: async (address) => (auth ? run(() => auth.resend({ type: 'signup', email: address })) : OFF),
      sendReset: async (address) => (auth ? run(() => auth.resetPasswordForEmail(address)) : OFF),
      finishReset: async (address, code, password) => {
        if (!auth) return OFF;
        const checked = await run(() => auth.verifyOtp({ email: address, token: code, type: 'recovery' }));
        return checked.error ? checked : run(() => auth.updateUser({ password }));
      },
      logOut: async () => { if (auth) await run(() => auth.signOut({ scope: 'local' })); },
    };
  }, [email]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAuth(): Auth {
  const auth = useContext(Context);
  if (!auth) throw new Error('useAuth needs AuthProvider');
  return auth;
}
