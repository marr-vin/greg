import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { emptyData, type AppData } from '@/lib/data';
import { newId } from '@/lib/format';
import { pull, push } from '@/lib/remote';
import { supabase } from '@/lib/supabase';
import { fromSnapshot, merge, same, toSnapshot, withServerIds, type Snapshot } from '@/lib/sync';
import { useAuth } from './AuthContext';
import { useGarage } from './GarageStore';

const KEY = 'greg.sync.v1';
type Meta = { userId: string; base: Snapshot | null; gregId: string | null; /** No email linked, as far as we know. */ guest: boolean };
export type SyncState = 'off' | 'syncing' | 'saved' | 'waiting';
type Sync = {
  state: SyncState;
  /** The short ID people can read out. Null until the first connection. */
  gregId: string | null;
  /** This garage belongs to an account with an email, and that login has run out. */
  expired: boolean;
  /** Saves online, signs out, then clears this account from the phone. Returns what went wrong, if anything. */
  logOut: () => Promise<string | null>;
  /** Clears this phone. With `account`, also deletes the account and everything saved online. Returns what went wrong, if anything. */
  erase: (account: boolean) => Promise<string | null>;
};
const Context = createContext<Sync | null>(null);
/** Keeps how this phone is set up, but nothing that belongs to a person. */
const blank = (d: AppData): AppData => ({ ...emptyData(), prefs: { ...emptyData().prefs, theme: d.prefs.theme, onboarded: d.prefs.onboarded } });

export function SyncProvider({ children }: { children: ReactNode }) {
  const { phase, data, fresh, update } = useGarage();
  const { user: person, available, checked, startGuest, logOut: authLogOut, deleteAccount } = useAuth(), userId = person?.id ?? null, guest = !!person?.guest;
  const [meta, setMeta] = useState<Meta | null | undefined>(undefined), [state, setState] = useState<SyncState>('off');
  const metaNow = useRef<Meta | null>(null), user = useRef<{ id: string; guest: boolean } | null>(null), running = useRef<Promise<boolean> | null>(null);
  useEffect(() => { user.current = userId ? { id: userId, guest } : null; }, [userId, guest]);

  const remember = useCallback(async (m: Meta | null) => {
    metaNow.current = m; setMeta(m);
    await (m ? AsyncStorage.setItem(KEY, JSON.stringify(m)) : AsyncStorage.removeItem(KEY));
  }, []);
  useEffect(() => {
    if (phase !== 'ready') return;
    AsyncStorage.getItem(KEY).then((t) => JSON.parse(t ?? 'null') as Meta | null).catch(() => null).then((m) => {
      // With no saved garage, an old record of the server would make every row look deleted here. Start over from the server instead.
      metaNow.current = m && fresh ? { ...m, base: null } : m; setMeta(metaNow.current);
    });
  }, [phase, fresh]);

  const once = useCallback(async (): Promise<boolean> => {
    const db = supabase, me = user.current;
    if (!db || !me) return false;
    const id = me.id;
    setState('syncing');
    try {
      const last = metaNow.current, start = { userId: id, base: null, gregId: null, guest: me.guest };
      if (last && last.userId !== id && last.guest) {
        // The garage was kept under an ID with no email. It is this person's, so it moves into the account they are in now.
        update((d) => withServerIds(d, newId, true)); await remember(start);
      } else if (last && last.userId !== id) {
        // It belongs to someone with their own login. Put it aside, and never send it to this account.
        let theirs = ''; update((d) => { theirs = JSON.stringify(d); return d; });
        await AsyncStorage.setItem(`greg.data.account.${last.userId}`, theirs); update(blank); await remember(start);
      }
      const { snapshot: remote, gregId } = await pull(db, id);
      if (user.current?.id !== id) return false;
      const base = metaNow.current?.userId === id ? metaNow.current.base : null;
      let want: Snapshot | null = null;
      update((d) => {
        const ready = withServerIds(d, newId), mine = toSnapshot(ready);
        want = merge(base, mine, remote);
        return same(want, mine) ? ready : fromSnapshot(want, ready);
      });
      const keep = async (now: Snapshot) => {
        // Someone logged in or out while this was being sent. Their garage must not be filed under the old account.
        if (user.current?.id !== id) throw new Error('Account changed');
        await remember({ userId: id, base: now, gregId, guest: me.guest });
      };
      await keep(remote);
      await push(db, id, want!, remote, keep);
      setState('saved'); return true;
    } catch { setState('waiting'); return false; }
  }, [update, remember]);
  /** One at a time. A call during a run waits for it, then runs again to catch later changes. */
  const syncNow = useCallback((): Promise<boolean> => {
    const next = (running.current ?? Promise.resolve(true)).then(once);
    const mine: Promise<boolean> = next.finally(() => { if (running.current === mine) running.current = null; });
    running.current = mine;
    return mine;
  }, [once]);

  const active = phase === 'ready' && meta !== undefined && !!userId;
  const dirty = useMemo(() => active && !same(toSnapshot(data), meta?.userId === userId ? meta?.base : null), [active, data, meta, userId]);
  useEffect(() => { if (active) { const t = setTimeout(() => void syncNow(), 0); return () => clearTimeout(t); } }, [active, userId, guest, syncNow]);
  useEffect(() => { if (active && dirty && state !== 'syncing') { const t = setTimeout(() => void syncNow(), state === 'waiting' ? 30000 : 1500); return () => clearTimeout(t); } }, [active, dirty, data, state, syncNow]);
  useEffect(() => { const sub = AppState.addEventListener('change', (s) => { if (s === 'active' && active) void syncNow(); }); return () => sub.remove(); }, [active, syncNow]);

  // Everyone gets an ID as soon as they start and there is a connection. Someone with an email logs in again instead.
  const needsId = available && checked && !userId && phase === 'ready' && data.prefs.onboarded && meta !== undefined && (!meta || meta.guest);
  useEffect(() => {
    if (!needsId) return;
    let here = true, timer: ReturnType<typeof setTimeout>;
    const attempt = async () => { if (!(await startGuest()) && here) timer = setTimeout(() => void attempt(), 30000); };
    void attempt();
    return () => { here = false; clearTimeout(timer); };
  }, [needsId, startGuest]);

  const forget = useCallback(async () => { user.current = null; await authLogOut(); await remember(null); setState('off'); }, [authLogOut, remember]);
  const logOut = useCallback(async () => {
    if (!(await syncNow())) return "Your latest changes aren't saved online yet. Connect to the internet, then log out.";
    // Off first, so the empty garage is neither sent online nor given a new ID.
    user.current = null; update((d) => { const b = blank(d); return { ...b, prefs: { ...b.prefs, onboarded: false } }; }); await forget(); return null;
  }, [syncNow, forget, update]);
  const erase = useCallback(async (account: boolean) => {
    if (account && user.current) { const { error } = await deleteAccount(); if (error) return error; }
    user.current = null; update(emptyData); await forget(); return null;
  }, [deleteAccount, forget, update]);
  const value = useMemo<Sync>(() => ({ state: userId ? state : 'off', gregId: meta?.gregId ?? null, expired: available && checked && !userId && !!meta && !meta.guest, logOut, erase }), [userId, available, checked, state, meta, logOut, erase]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useSync(): Sync {
  const sync = useContext(Context);
  if (!sync) throw new Error('useSync needs SyncProvider');
  return sync;
}
