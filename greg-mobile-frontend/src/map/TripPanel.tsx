import { ActivityIndicator, Linking, ScrollView, View } from 'react-native';
import { NoLocation } from '@/components/NoLocation';
import { Banner, Button, Empty, Icon, IconButton, IconTile, Row, T } from '@/components/ui';
import { dialable } from '@/lib/places';
import { formatMetres, formatMinutes, type Route } from '@/lib/route';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import type { useTrip } from './useTrip';

const arrival = (seconds: number) => { const d = new Date(Date.now() + seconds * 1000); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
/** The next turn, large enough to read at a glance. */
export function NextTurn({ trip }: { trip: NonNullable<ReturnType<typeof useTrip>['trip']> }) {
  const { colors } = useTheme();
  if (trip.phase !== 'driving') return null;
  const { now, lost, at } = trip, vague = !!at && at.accuracy > 80;
  return <View accessible accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.hero, paddingHorizontal: space.screen, paddingVertical: space.md, minHeight: 92 }}>
    <Icon name={lost ? 'map-marker-question-outline' : now.next.icon} size={44} color={colors.onHero} />
    <View style={{ flex: 1 }}>{lost ? null : <T v="headline" tabular accessibilityRole="text" style={{ color: colors.onHero }}>{formatMetres(now.toNext)}</T>}
      <T v="strong" style={{ color: colors.onHero }}>{lost ? "You've left the route. Finding a new one" : now.next.text}</T>
      {vague ? <T v="caption" style={{ color: colors.heroMuted }}>Weak GPS signal, so this may be behind</T> : null}</View>
  </View>;
}
function Steps({ route, from = 0 }: { route: Route; from?: number }) {
  return <View>{route.steps.slice(from).map((s, i, all) => <Row key={`${from + i}`} first={i === 0} title={s.text} left={<IconTile name={s.icon} size={40} />}
    detail={i < all.length - 1 ? `Then ${formatMetres(all[i + 1].metres - s.metres)}` : undefined} />)}</View>;
}
export function TripPanel({ trip, voice, plan, start, close, toggleVoice }: ReturnType<typeof useTrip>) {
  const { colors } = useTheme();
  if (!trip) return null;
  const { to } = trip, tel = dialable(to.phone);
  const round = { borderRadius: radius.full, backgroundColor: colors.sunken };
  const call = tel ? <IconButton icon="phone" label={`Call ${to.name}`} onPress={() => { Linking.openURL(`tel:${tel}`).catch(() => {}); }} style={round} /> : null;
  const driving = trip.phase === 'driving';
  const left = driving ? trip.now : trip.phase === 'ready' ? { left: trip.route.metres, seconds: trip.route.seconds } : null;
  return <ScrollView contentContainerStyle={{ paddingHorizontal: space.screen, paddingTop: space.md, paddingBottom: space.xl, gap: space.md }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <View style={{ flex: 1 }}>
        {left ? <T v="headline" tabular>{formatMinutes(left.seconds)}, {formatMetres(left.left)}</T> : <T v="section">{to.name}</T>}
        {left ? <T v="secondary" tabular>{driving ? `${to.name}, about ${arrival(left.seconds)}` : `To ${to.name}. Time doesn't count traffic.`}</T> : null}
      </View>
      {driving ? <IconButton icon={voice ? 'volume-high' : 'volume-off'} label={voice ? 'Turn the voice off' : 'Turn the voice on'} onPress={toggleVoice} style={round} /> : call}
      {driving ? null : <IconButton icon="close" label="Close directions" onPress={close} style={round} />}
    </View>
    {trip.phase === 'finding' ? <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', padding: space.xl, gap: space.md }}><ActivityIndicator color={colors.primary} /><T tone="textMuted">Finding the way</T></View> : null}
    {trip.phase === 'nolocation' ? <NoLocation problem={trip.problem} why="GREG needs to know where you are to show the way." retry={() => void plan(to)} /> : null}
    {trip.phase === 'noroute' ? <Empty compact icon="map-marker-off-outline" title="We couldn't work out the way" body="Check your connection, then try again. The place is still marked on the map." action="Try again" onAction={() => void plan(to)} /> : null}
    {trip.phase === 'ready' ? <><Button icon="navigation-variant" title="Start" label={`Start directions to ${to.name}`} onPress={() => void start(to, trip.route, trip.from)} /><Steps route={trip.route} /></> : null}
    {driving ? <><Button kind="danger" title="End" label="End directions" onPress={close} /><T v="secondary">Keep GREG open while you drive. Directions stop if you leave the app.</T><Steps route={trip.route} from={Math.max(0, trip.route.steps.indexOf(trip.now.next))} /></> : null}
    {trip.phase === 'arrived' ? <><Banner text="You have arrived." /><Button title="Done" onPress={close} /></> : null}
  </ScrollView>;
}
