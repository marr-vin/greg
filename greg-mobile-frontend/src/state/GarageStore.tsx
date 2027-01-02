import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { emptyData, partStates, type AppData, type PartState, type Prefs, type Vehicle } from '@/lib/data';
import { todayISO } from '@/lib/dates';
import { loadData, saveData } from '@/lib/storage';
import { keepCount } from '@/lib/usage';

type Store = {
  phase: 'loading' | 'ready' | 'error';
  data: AppData; today: string; vehicle: Vehicle | null; states: PartState[];
  damaged: boolean; /** Started with no saved data, so an empty garage doesn't mean things were deleted. */ fresh: boolean; saveFailed: boolean;
  update: (change: (d: AppData) => AppData) => void;
  setPrefs: (p: Partial<Prefs>) => void;
  retry: () => void;
};
const Context = createContext<Store | null>(null);

export function GarageProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Store['phase']>('loading');
  const [data, setData] = useState<AppData>(emptyData);
  const [damaged, setDamaged] = useState(false), [fresh, setFresh] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [today, setToday] = useState(() => todayISO());
  const latest = useRef(data);

  const load = useCallback(() => {
    loadData().then((r) => { const now = keepCount(r.data, todayISO()); latest.current = now; setData(now); setDamaged(r.damaged); setFresh(r.fresh); setPhase('ready'); }, () => setPhase('error'));
  }, []);
  useEffect(load, [load]);
  // The date moves on while the app sits in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setToday(todayISO()); });
    return () => sub.remove();
  }, []);

  const update = useCallback((change: (d: AppData) => AppData) => {
    const next = keepCount(change(latest.current), todayISO());
    latest.current = next;
    setData(next);
    saveData(next).then(() => setSaveFailed(false), () => setSaveFailed(true));
  }, []);
  // A new day: the odometers move on.
  useEffect(() => { if (phase === 'ready' && keepCount(latest.current, today) !== latest.current) update((d) => d); }, [phase, today, update]);
  const setPrefs = useCallback((p: Partial<Prefs>) => update((d) => ({ ...d, prefs: { ...d.prefs, ...p } })), [update]);
  const retry = useCallback(() => { setPhase('loading'); load(); }, [load]);

  const vehicle = useMemo(() => data.vehicles.find((v) => v.id === data.activeId) ?? null, [data]);
  const states = useMemo(() => (vehicle ? partStates(data, vehicle, today) : []), [data, vehicle, today]);
  const value = useMemo(() => ({ phase, data, today, vehicle, states, damaged, fresh, saveFailed, update, setPrefs, retry }), [phase, data, today, vehicle, states, damaged, fresh, saveFailed, update, setPrefs, retry]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useGarage(): Store {
  const store = useContext(Context);
  if (!store) throw new Error('useGarage needs GarageProvider');
  return store;
}
