import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Banner, Button, Empty, IconButton, IconTile, Segments, T, TabHeader } from '@/components/ui';
import { ACCRA, directionsUrl, findNearby, formatDistance, googleMapsSearch, savedPlaces, savePlaces, RADIUS_KM, type Coords, type Place, type PlaceKind } from '@/lib/places';
import { PlacesMap } from '@/map/PlacesMap';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Where = { center: Coords; located: boolean };
type Search = { phase: 'loading' } | { phase: 'unavailable' } | { phase: 'done'; places: Place[]; saved?: boolean };
async function locate(): Promise<Where> {
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return { center: ACCRA, located: false };
    const position = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), new Promise<null>((r) => setTimeout(() => r(null), 12000))])
      ?? await Location.getLastKnownPositionAsync();
    return position ? { center: { lat: position.coords.latitude, lng: position.coords.longitude }, located: true } : { center: ACCRA, located: false };
  } catch { return { center: ACCRA, located: false }; }
}
export default function MapTab() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const [where, setWhere] = useState<Where | null>(null);
  const [search, setSearch] = useState<Search>({ phase: 'loading' });
  const [picked, setPicked] = useState<{ from?: string; kind: PlaceKind | 'all' }>({ kind: 'all' });
  const [selected, setSelected] = useState<string | null>(null);
  const list = useRef<FlatList<Place>>(null), run = useRef(0);
  // A link from Emergency sets the filter until the user picks a chip.
  const linked = params.kind === 'fuel' || params.kind === 'mechanic' ? params.kind : undefined;
  const kind = linked && picked.from !== linked ? linked : picked.kind;
  const load = useCallback(async (known?: Where) => {
    const mine = ++run.current;
    setSearch({ phase: 'loading' });
    const at = known ?? (await locate());
    if (mine !== run.current) return;
    setWhere(at);
    const r = await findNearby(at.center);
    if (r.ok) { if (r.places.length) void savePlaces(at.center, r.places); if (mine === run.current) setSearch({ phase: 'done', places: r.places }); return; }
    const old = await savedPlaces(at.center);
    if (mine === run.current) setSearch(old ? { phase: 'done', places: old, saved: true } : { phase: 'unavailable' });
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads once when the tab first opens
  useEffect(() => { void load(); }, [load]);
  const all = useMemo(() => (search.phase === 'done' ? search.places : []), [search]);
  const shown = useMemo(() => (kind === 'all' ? all : all.filter((p) => p.kind === kind)), [all, kind]);
  const select = useCallback((id: string) => { setSelected(id); const i = shown.findIndex((p) => p.id === id); if (i >= 0) list.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0 }); }, [shown]);
  const setKind = (k: PlaceKind | 'all') => { setPicked({ from: linked, kind: k }); setSelected(null); };

  return <View style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top }}>
    <View style={{ width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: space.screen, paddingBottom: 14 }}>
      <TabHeader title="Find help nearby" right={<IconButton icon="crosshairs-gps" label="Search again from my location" onPress={() => void load()} style={{ borderRadius: radius.full, backgroundColor: colors.sunken }} />} />
      <Segments value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'mechanic', label: 'Mechanics' }, { value: 'fuel', label: 'Fuel stations' }]} />
    </View>
    <View style={{ height: Math.round(Math.min(360, Math.max(170, height * 0.34))) }}>
      <PlacesMap center={where?.center ?? ACCRA} located={!!where?.located} places={shown} selected={selected} onSelect={select} />
    </View>
    <View style={{ flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' }}>
      <FlatList ref={list} data={shown} keyExtractor={(p) => p.id} onScrollToIndexFailed={() => {}} contentContainerStyle={{ paddingHorizontal: space.screen, paddingTop: space.sm, paddingBottom: space.xl }}
        ListHeaderComponent={search.phase === 'done' && search.saved ? <Banner kind="warn" text="We couldn't refresh the list. These are the places from your last search." action="Try again" onAction={() => void load(where ?? undefined)} /> : where && !where.located ? <Banner kind="warn" text="We don't have your location, so the map is centred on Accra." action="Use my location" onAction={() => void load()} /> : undefined}
        ListEmptyComponent={search.phase === 'loading' ? <View style={{ alignItems: 'center', padding: space.xl, gap: space.md }}><ActivityIndicator color={colors.primary} /><T tone="textMuted">{where ? 'Finding places near you' : 'Finding your location'}</T></View>
          : <View><Empty compact {...(search.phase === 'unavailable' ? { icon: 'cloud-off-outline', title: "The places service isn't responding", body: 'There may still be places nearby. Try again in a moment.', action: 'Try again', onAction: () => void load(where ?? undefined) }
            : { icon: 'map-marker-off-outline', title: `Nothing found within ${RADIUS_KM} km`, body: 'OpenStreetMap has no matching places listed here. Local knowledge may do better.' })} />
            <Button kind="plain" title="Search Google Maps instead" onPress={() => { Linking.openURL(googleMapsSearch(kind, where?.located ? where.center : null)).catch(() => {}); }} /></View>}
        renderItem={({ item: p }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, borderBottomWidth: 1, borderColor: colors.border, }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.kind === 'fuel' ? 'fuel station' : 'mechanic'}, ${formatDistance(p.distanceKm)}. Show on map`} onPress={() => setSelected(p.id)} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 170, minHeight: 80, paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <IconTile name={p.kind === 'fuel' ? 'gas-station' : 'wrench'} /><View style={{ flex: 1 }}><T v="strong">{p.name}</T><T v="secondary" tabular>{formatDistance(p.distanceKm)}{p.detail ? `, ${p.detail}` : ''}</T></View></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Directions to ${p.name}`} onPress={() => { Linking.openURL(directionsUrl(p)).catch(() => {}); }} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: space.lg, borderRadius: 22, justifyContent: 'center', backgroundColor: p.id === selected ? colors.primary : colors.sunken, opacity: pressed ? 0.6 : 1 })}><T v="label" style={{ color: p.id === selected ? colors.onPrimary : colors.text }}>Directions</T></Pressable></View>} />
    </View>
  </View>;
}
