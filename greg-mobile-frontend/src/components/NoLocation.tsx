import { Linking, Platform } from 'react-native';
import type { NoFix } from '@/lib/location';
import { Banner } from './ui';
/** Says why there is no location and gives the one step that fixes it. */
export function NoLocation({ problem, why, retry }: { problem: NoFix; why: string; retry: () => void }) {
  const web = Platform.OS === 'web';
  const open = () => { Linking.openSettings().catch(() => {}); };
  const [text, action, go] = {
    ask: [`${why} It's only used for finding places and directions.`, 'Use my location', retry] as const,
    blocked: web ? [`${why} Allow location for this page in your browser, then try again.`, 'Try again', retry] as const : [`${why} Location is turned off for GREG in your phone's settings.`, 'Open settings', open] as const,
    off: ["Location is switched off on this phone. Switch it on, then come back here.", 'Try again', retry] as const,
    slow: ["We can't find your location yet. It works best outside or near a window.", 'Try again', retry] as const,
  }[problem];
  return <Banner kind="warn" text={text} action={action} onAction={go} />;
}
