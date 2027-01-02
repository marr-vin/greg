import { useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from 'react';
import { Linking, type ViewProps } from 'react-native';
import { WebView as RawWebView } from 'react-native-webview';
import type { Coords, Place } from '@/lib/places';
import { useTheme } from '@/theme/ThemeProvider';
import { USER_AGENT } from '@/lib/places';
import { mapHtml, mapRoute, mapState } from './html';
type WebHandle = { injectJavaScript: (script: string) => void };
// react-native-webview 14.0.1's own prop types collapse to "never" with React Native 0.88, so the props used here are typed by hand.
const WebView = RawWebView as unknown as ComponentType<ViewProps & {
  ref?: Ref<WebHandle>; source: { html: string; baseUrl: string }; originWhitelist: string[]; applicationNameForUserAgent: string;
  onLoadStart: () => void; onMessage: (e: { nativeEvent: { data: string } }) => void; onShouldStartLoadWithRequest: (r: { url: string }) => boolean;
}>;
export type PlacesMapProps = { center: Coords; located: boolean; places: Place[]; selected: string | null; onSelect: (id: string) => void;
  /** The road to draw, which way the car faces, and whether the map stays with it. */ route?: [number, number][] | null; heading?: number | null; following?: boolean };
// OpenStreetMap's tile server refuses requests that carry no referrer.
const BASE = 'https://localhost/';
export function PlacesMap({ center, located, places, selected, onSelect, route = null, heading = null, following = false }: PlacesMapProps) {
  const { colors, scheme } = useTheme();
  const view = useRef<WebHandle>(null);
  const [ready, setReady] = useState(false);
  const html = useMemo(() => mapHtml(colors, scheme === 'dark', 'native'), [colors, scheme]);
  const state = mapState(center, located, places, selected, heading, following), road = useMemo(() => mapRoute(route), [route]);
  useEffect(() => { if (ready) view.current?.injectJavaScript(`${road === 'null' ? 'window.gregPlaces();' : ''}window.gregRoute(${road});true;`); }, [ready, road]);
  useEffect(() => { if (ready) view.current?.injectJavaScript(`window.gregUpdate(${state});true;`); }, [ready, state, road]);
  return <WebView key={scheme} ref={view} source={{ html, baseUrl: BASE }} style={{ flex: 1, backgroundColor: colors.sunken }} originWhitelist={['*']} applicationNameForUserAgent={USER_AGENT} onLoadStart={() => setReady(false)}
    onMessage={(e) => { try { const m = JSON.parse(e.nativeEvent.data); if (m.source !== 'greg-map') return; if (m.id) onSelect(m.id); else setReady(true); } catch { /* not ours */ } }}
    onShouldStartLoadWithRequest={(r) => { if (r.url.startsWith(BASE) || r.url.startsWith('about:') || r.url.startsWith('data:')) return true; if (r.url.startsWith('https://')) Linking.openURL(r.url).catch(() => {}); return false; }}
    accessibilityLabel="Map of nearby places. The same places are in the list below." />;
}
