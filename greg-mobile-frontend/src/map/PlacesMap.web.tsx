import { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '@/theme/ThemeProvider';
import { mapHtml, mapRoute, mapState } from './html';
import type { PlacesMapProps } from './PlacesMap';
export function PlacesMap({ center, located, places, selected, onSelect, route = null, heading = null, following = false }: PlacesMapProps) {
  const { colors, scheme } = useTheme();
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const html = useMemo(() => mapHtml(colors, scheme === 'dark', 'web'), [colors, scheme]);
  const state = mapState(center, located, places, selected, heading, following), road = useMemo(() => mapRoute(route), [route]);
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      try { const m = JSON.parse(e.data); if (m.source !== 'greg-map') return; if (m.id) onSelect(m.id); else setReady(true); } catch { /* not ours */ }
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onSelect]);
  useEffect(() => { if (ready) frame.current?.contentWindow?.postMessage(`{"gregRoute":${road}}`, '*'); }, [ready, road, html]);
  useEffect(() => { if (ready) frame.current?.contentWindow?.postMessage(`{"gregState":${state}}`, '*'); }, [ready, state, road, html]);
  return <iframe ref={frame} title="Map of nearby places" srcDoc={html} style={{ display: 'block', border: 0, width: '100%', height: '100%' }} />;
}
