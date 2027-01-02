import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { supabase } from '@/lib/supabase';
type Result = { error: string | null; needsCode?: boolean };
/** `guest` means known by their ID only, with no email linked. */
export type User = { id: string; email: string | null; guest: boolean };
type Auth = {
  available: boolean; user: User | null;
  /** True once we know whether someone is signed in on this phone. */
  checked: boolean;
  /** Gives a new person their ID. Nothing to type. */
  startGuest: () => Promise<boolean>;
  /** Links an email to the ID they already have. Needs the code from the email, then a password. */
  linkEmail: (email: string) => Promise<Result>;
  finishLink: (email: string, code: string | null, password: string) => Promise<Result>;
  logIn: (email: string, password: string) => Promise<Result>;
  sendReset: (email: string) => Promise<Result>;
  finishReset: (email: string, code: string, password: string) => Promise<Result>;
  logOut: () => Promise<void>;
  deleteAccount: () => Promise<Result>;
};
const OFF: Result = { error: 'Accounts are not connected in this build.' };
export function friendlyError(message: string): string {
  if (/network|fetch|timeout|abort/i.test(message)) return "Can't reach the server. Check your connection and try again.";
  if (/invalid login/i.test(message)) return 'That email and password do not match.';
  if (/already (been )?registered|email_exists/i.test(message)) return 'That email already has an account. Log in instead.';
  if (/expired|invalid.*(token|otp)|(token|otp).*invalid/i.test(message)) return 'That code is wrong or has expired. Send a new one.';
  if (/rate limit|too many|security purposes/i.test(message)) return 'Too many tries. Wait a minute, then try again.';
  if (/not authorized|sending .*email/i.test(message)) return "We couldn't send the email. Try again later.";
  if (/not confirmed/i.test(message)) return 'This email is not verified yet.';
  if (/different from the old/i.test(message)) return 'Choose a password you have not used here before.';
  if (/weak|pwned|password should|password cannot|characters/i.test(message)) return 'Choose a stronger password.';
  if (/invalid.*email|email.*invalid/i.test(message)) return 'Check the email address.';
  // Never the server's own words, which can describe how it works inside.
  return 'Something went wrong. Try again in a moment.';
}
async function run(call: () => Promise<{ error: { message: string } | null }>): Promise<Result> {
  try { const { error } = await call(); return { error: error ? friendlyError(error.message) : null }; }
  catch (e) { return { error: friendlyError(e instanceof Error ? e.message : 'network') }; }
}
const Context = createContext<Auth | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null), [checked, setChecked] = useState(!supabase);
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      const u = session?.user, next: User | null = u ? { id: u.id, email: u.email || null, guest: !u.email } : null;
      setUser((old) => (next && old?.id === next.id && old.email === next.email ? old : next)); setChecked(true);
    });
    const app = AppState.addEventListener('change', (s) => (s === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh()));
    return () => { data.subscription.unsubscribe(); app.remove(); };
  }, []);
  const value = useMemo<Auth>(() => {
    const auth = supabase?.auth;
    return {
      available: !!auth, user, checked,
      startGuest: async () => {
        if (!auth) return false;
        try {
          // Offline with an old session also looks signed out. Only a clear "nobody" gets a new ID.
          const { data, error } = await auth.getSession();
          if (error) return false;
          return !!data.session || !(await auth.signInAnonymously()).error;
        } catch { return false; }
      },
      linkEmail: async (address) => {
        if (!auth) return OFF;
        let needsCode = true;
        const r = await run(async () => { const res = await auth.updateUser({ email: address }); needsCode = res.data.user?.email?.toLowerCase() !== address.toLowerCase(); return res; });
        return { ...r, needsCode };
      },
      finishLink: async (address, code, password) => {
        if (!auth) return OFF;
        if (code !== null) { const checkedCode = await run(() => auth.verifyOtp({ email: address, token: code, type: 'email_change' })); if (checkedCode.error) return checkedCode; }
        const r = await run(() => auth.updateUser({ password }));
        if (!r.error) await run(() => auth.refreshSession());
        return r;
      },
      logIn: async (address, password) => (auth ? run(() => auth.signInWithPassword({ email: address, password })) : OFF),
      sendReset: async (address) => (auth ? run(() => auth.resetPasswordForEmail(address)) : OFF),
      finishReset: async (address, code, password) => {
        if (!auth) return OFF;
        const ok = await run(() => auth.verifyOtp({ email: address, token: code, type: 'recovery' }));
        return ok.error ? ok : run(() => auth.updateUser({ password }));
      },
      logOut: async () => { if (auth) await run(() => auth.signOut({ scope: 'local' })); },
      deleteAccount: async () => { const db = supabase; return db ? run(async () => db.rpc('delete_my_account')) : OFF; },
    };
  }, [user, checked]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAuth(): Auth {
  const auth = useContext(Context);
  if (!auth) throw new Error('useAuth needs AuthProvider');
  return auth;
}
