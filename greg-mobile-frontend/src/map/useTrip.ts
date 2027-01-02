import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { follow, locate, type Moving, type NoFix } from '@/lib/location';
import type { Coords, Place } from '@/lib/places';
import { findRoute, progress, spoken, type Progress, type Route } from '@/lib/route';

/** One journey to one place: working out the road, then following it. */
export type Trip = { to: Place } & (
  | { phase: 'finding' } | { phase: 'nolocation'; problem: NoFix } | { phase: 'noroute' }
  | { phase: 'ready'; route: Route; from: Coords }
  | { phase: 'driving'; route: Route; from: Coords; at: Moving | null; now: Progress; /** Off the route, and looking for a new one. */ lost: boolean }
  | { phase: 'arrived'; route: Route; from: Coords });
const AWAKE = 'greg-trip';
/** A position vaguer than this can't tell one road from the next. */
const VAGUE_M = 80, OFF_M = 60, REROUTE_MS = 15000;

export function useTrip() {
  const [trip, setTrip] = useState<Trip | null>(null), [voice, setVoice] = useState(true);
  const run = useRef(0), stop = useRef<(() => void) | null>(null), loud = useRef(true);
  const say = useCallback((text: string) => { if (!loud.current) return; try { void Speech.stop(); Speech.speak(text, { language: 'en' }); } catch { /* No voice on this phone; the words are on the screen. */ } }, []);
  const halt = useCallback(() => {
    run.current += 1; stop.current?.(); stop.current = null;
    try { void Speech.stop(); } catch { /* nothing to stop */ }
    deactivateKeepAwake(AWAKE).catch(() => {});
  }, []);
  useEffect(() => halt, [halt]);

  const plan = useCallback(async (to: Place) => {
    halt(); const mine = run.current;
    setTrip({ to, phase: 'finding' });
    const fix = await locate(undefined, { exact: true });
    if (mine !== run.current) return;
    if ('problem' in fix) { setTrip({ to, phase: 'nolocation', problem: fix.problem }); return; }
    const route = await findRoute(fix.at, to);
    if (mine === run.current) setTrip(route ? { to, phase: 'ready', route, from: fix.at } : { to, phase: 'noroute' });
  }, [halt]);

  const start = useCallback(async (to: Place, first: Route, from: Coords) => {
    halt(); const mine = run.current;
    let route = first, along = 0, closest = Infinity, strays = 0, asked = Date.now(), asking = false, told = new Map<number, number>();
    const take = (r: Route) => { route = r; along = 0; closest = Infinity; strays = 0; told = new Map(); };
    const begin = progress(route, from);
    setTrip({ to, phase: 'driving', route, from, at: null, now: begin, lost: false });
    activateKeepAwakeAsync(AWAKE).catch(() => {});
    say(route.steps[0].text);
    const reroute = async (at: Coords) => {
      if (asking || Date.now() - asked < REROUTE_MS) return;
      asking = true; asked = Date.now();
      const next = await findRoute(at, to);
      asking = false;
      if (mine !== run.current || !next) return;
      take(next); say(`New route. ${next.steps[0].text}`);
      setTrip({ to, phase: 'driving', route: next, from: at, at: null, now: progress(next, at), lost: false });
    };
    const move = (at: Moving) => {
      if (mine !== run.current) return;
      const sure = at.accuracy <= VAGUE_M, now = progress(route, at, along);
      if (!sure) { setTrip((t) => (t?.phase === 'driving' ? { ...t, at } : t)); return; }
      if (now.arrived) { halt(); say(`You have arrived at ${to.name}`); setTrip({ to, phase: 'arrived', route, from: at }); return; }
      // Many trips start in a yard away from any road, so "off the route" means further from it than we have been.
      closest = Math.min(closest, now.off);
      strays = now.off > closest + OFF_M ? strays + 1 : 0;
      const lost = strays >= 3;
      if (lost) void reroute(at);
      else {
        along = Math.max(along, now.metres);
        // Each turn is called out when it comes up, again when it is close, and once more on top of it.
        const i = route.steps.indexOf(now.next), near = now.toNext <= 40 ? 3 : now.toNext <= 250 ? 2 : 1;
        if (near > (told.get(i) ?? 0)) { told.set(i, near); say(spoken(now.toNext, now.next.text)); }
      }
      setTrip({ to, phase: 'driving', route, from, at, now, lost });
    };
    try {
      const off = await follow(move);
      if (mine === run.current) stop.current = off; else off();
    } catch { if (mine === run.current) { halt(); setTrip({ to, phase: 'nolocation', problem: 'slow' }); } }
  }, [halt, say]);

  const close = useCallback(() => { halt(); setTrip(null); }, [halt]);
  const toggleVoice = useCallback(() => { loud.current = !loud.current; setVoice(loud.current); if (!loud.current) { try { void Speech.stop(); } catch { /* nothing to stop */ } } }, []);
  return useMemo(() => ({ trip, voice, plan, start, close, toggleVoice }), [trip, voice, plan, start, close, toggleVoice]);
}
