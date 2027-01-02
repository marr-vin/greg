import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, FlatList, Linking, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AskLocation, NoLocation } from '@/components/NoLocation';
import { Banner, Button, Chip, Chips, Empty, IconButton, IconTile, Segments, T, TabHeader } from '@/components/ui';
import { locate, mayLocate, TOWNS, type NoFix } from '@/lib/location';
import { ACCRA, dialable, findNearby, formatDistance, readHours, savedPlaces, savePlaces, distanceKm, type Coords, type Place, type PlaceKind } from '@/lib/places';
import { PlacesMap } from '@/map/PlacesMap';
import { NextTurn, TripPanel } from '@/map/TripPanel';
import { useTrip } from '@/map/useTrip';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** `problem` says why this is a town and not where the person is. */
type Where = { center: Coords; problem?: NoFix; town?: string };
type Search = { phase: 'loading' } | { phase: 'unavailable' } | { phase: 'done'; places: Place[]; km?: number; saved?: boolean };
export default function MapTab() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const [where, setWhere] = useState<Where | null>(null);
  const [search, setSearch] = useState<Search>({ phase: 'loading' });
  const [picked, setPicked] = useState<{ from?: string; kind: PlaceKind | 'all' }>({ kind: 'all' });
  const [selected, setSelected] = useState<string | null>(null);
  const journey = useTrip(), { trip, close, plan } = journey;
  const list = useRef<FlatList<Place>>(null), run = useRef(0);
  // A link from Emergency sets the filter until the user picks a chip.
  const linked = params.kind === 'fuel' || params.kind === 'mechanic' ? params.kind : undefined;
  const kind = linked && picked.from !== linked ? linked : picked.kind;
  const load = useCallback(async (known?: Where, explain = false) => {
    const mine = ++run.current;
    const look = async (at: Where) => {
      setWhere(at);
      const r = await findNearby(at.center);
      if (r.ok) { if (r.places.length) void savePlaces(at.center, r.places); if (mine === run.current) setSearch({ phase: 'done', places: r.places, km: r.km }); return; }
      const old = await savedPlaces(at.center);
      if (mine === run.current) setSearch(old ? { phase: 'done', places: old, saved: true } : { phase: 'unavailable' });
    };
    setSearch({ phase: 'loading' });
    if (known) { await look(known); return; }
    // A recent position fills the list straight away. The exact one only reloads it if it turns out to be somewhere else.
    const early: { at?: Coords; job?: Promise<void> } = {};
    const fix = await locate((at) => { if (mine === run.current) { early.at = at; early.job = look({ center: at }); } }, { explain });
    await early.job;
    if (mine !== run.current) return;
    if ('at' in fix && early.at && distanceKm(early.at, fix.at) < 0.3) { setWhere({ center: fix.at }); return; }
    if ('problem' in fix && fix.problem === 'first') { setWhere({ center: ACCRA, problem: 'first' }); return; }
    await look('at' in fix ? { center: fix.at } : { center: ACCRA, problem: fix.problem, town: 'Accra' });
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads once when the tab first opens
  useEffect(() => { void load(undefined, true); }, [load]);
  // Someone who just allowed location in the settings comes back to a map that already knows.
  const first = where?.problem === 'first', stuck = !!where?.problem && !first, waiting = trip?.phase === 'nolocation' ? trip.to : null;
  useEffect(() => {
    if (!stuck && !waiting) return;
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void mayLocate(!!waiting).then((ok) => { if (!ok) return; if (stuck) void load(); if (waiting) void plan(waiting); }); });
    return () => sub.remove();
  }, [stuck, waiting, load, plan]);
  const travelling = !!trip;
  useEffect(() => { if (!travelling) return; const sub = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; }); return () => sub.remove(); }, [travelling, close]);

  const all = useMemo(() => (search.phase === 'done' ? search.places : []), [search]);
  const shown = useMemo(() => (kind === 'all' ? all : all.filter((p) => p.kind === kind)), [all, kind]);
  const select = useCallback((id: string) => { setSelected(id); const i = shown.findIndex((p) => p.id === id); if (i >= 0) list.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0 }); }, [shown]);
  const setKind = (k: PlaceKind | 'all') => { setPicked({ from: linked, kind: k }); setSelected(null); };
  const go = (p: Place) => { setSelected(p.id); void plan(p); };

  const route = trip && 'route' in trip ? trip.route : null, driving = trip?.phase === 'driving', at = driving ? trip.at : null;
  const center: Coords = at ?? (trip && 'from' in trip ? trip.from : where?.center ?? ACCRA);
  const located = route ? true : !!where && !where.problem;
  const marks = useMemo(() => (trip ? [trip.to] : shown), [trip, shown]);
  const noun = kind === 'fuel' ? 'fuel stations' : kind === 'mechanic' ? 'mechanics' : 'places';

  return <View style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top }}>
    {driving ? <NextTurn trip={trip} /> : <View style={{ width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: space.screen, paddingBottom: trip ? 0 : 14 }}>
      <TabHeader title={trip ? 'Directions' : 'Find help nearby'} right={trip || first ? undefined : <IconButton icon="crosshairs-gps" label="Search again from my location" onPress={() => void load()} style={{ borderRadius: radius.full, backgroundColor: colors.sunken }} />} />
      {trip || first ? null : <Segments value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'mechanic', label: 'Mechanics' }, { value: 'fuel', label: 'Fuel stations' }]} />}
    </View>}
    <View style={{ height: Math.round(driving ? Math.max(200, height * 0.46) : Math.min(360, Math.max(170, height * 0.34))) }}>
      <PlacesMap center={center} located={located} places={marks} selected={selected} onSelect={select} route={route?.line} heading={at?.heading ?? null} following={!!at} />
    </View>
    <View style={{ flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' }}>
      {trip ? <TripPanel {...journey} /> : first ? <ScrollView><AskLocation onContinue={() => { setWhere(null); void load(); }} /></ScrollView> : <FlatList ref={list} data={shown} keyExtractor={(p) => p.id} onScrollToIndexFailed={() => {}} contentContainerStyle={{ paddingHorizontal: space.screen, paddingTop: space.sm, paddingBottom: space.xl }}
        ListHeaderComponent={<View style={{ gap: space.md }}>
          {where?.problem ? <><NoLocation problem={where.problem} why="GREG needs your location to show what's near you." retry={() => void load()} />
            <T v="label">Or choose a town</T><Chips>{TOWNS.map((t) => <Chip key={t.name} label={t.name} selected={where.town === t.name} onPress={() => { setSelected(null); void load({ center: t.at, town: t.name, problem: where.problem }); }} />)}</Chips></> : null}
          {search.phase === 'done' && search.saved ? <Banner kind="warn" text="We couldn't refresh the list. These are the places from your last search." action="Try again" onAction={() => void load(where ?? undefined)} /> : null}</View>}
        ListEmptyComponent={search.phase === 'loading' ? <View style={{ alignItems: 'center', padding: space.xl, gap: space.md }}><ActivityIndicator color={colors.primary} /><T tone="textMuted">{where ? 'Finding places nearby' : 'Finding your location'}</T></View>
          : search.phase === 'unavailable' ? <Empty compact icon="cloud-off-outline" title="The list of places isn't loading" body="There may still be places nearby. Check your connection, then try again." action="Try again" onAction={() => void load(where ?? undefined)} />
            : <Empty compact icon="map-marker-off-outline" title={search.km ? `No ${noun} listed within ${search.km} km` : `No ${noun} in your last list`} body="The map doesn't know every place yet. Someone local may know one." />}
        renderItem={({ item: p }) => <PlaceRow p={p} on={p.id === selected} onShow={() => setSelected(p.id)} onGo={() => go(p)} />} />}
    </View>
  </View>;
}
function PlaceRow({ p, on, onShow, onGo }: { p: Place; on: boolean; onShow: () => void; onGo: () => void }) {
  const { colors } = useTheme(), tel = dialable(p.phone);
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, borderBottomWidth: 1, borderColor: colors.border }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.kind === 'fuel' ? 'fuel station' : 'mechanic'}, ${formatDistance(p.distanceKm)}. Show on map`} onPress={onShow} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150, minHeight: 80, paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <IconTile name={p.kind === 'fuel' ? 'gas-station' : 'wrench'} /><View style={{ flex: 1 }}><T v="strong">{p.name}</T><T v="secondary" tabular>{formatDistance(p.distanceKm)}{p.detail ? `, ${p.detail}` : ''}</T>{p.hours ? <T v="secondary" tabular>{readHours(p.hours)}</T> : null}</View></Pressable>
    {tel ? <IconButton icon="phone" label={`Call ${p.name}`} onPress={() => { Linking.openURL(`tel:${tel}`).catch(() => {}); }} style={{ borderRadius: radius.full, backgroundColor: colors.sunken }} /> : null}
    <Button kind={on ? 'primary' : 'secondary'} title="Directions" label={`Directions to ${p.name}`} onPress={onGo} style={{ minHeight: 44, paddingHorizontal: space.lg, borderRadius: 22 }} /></View>;
}
