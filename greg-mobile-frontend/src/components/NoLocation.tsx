import { Linking, Platform, View } from 'react-native';
import type { NoFix } from '@/lib/location';
import { space } from '@/theme/tokens';
import { Banner, Button, IconTile, T } from './ui';
/** Shown once, before the phone's own permission question, so nobody has to answer it without knowing why. */
export const AskLocation = ({ onContinue }: { onContinue: () => void }) => <View style={{ alignItems: 'center', gap: space.md, padding: space.screen }}>
  <IconTile name="crosshairs-gps" size={64} />
  <T v="headline" center>{"Let GREG use your phone's location"}</T>
  <T center tone="textMuted" style={{ maxWidth: 340 }}>It finds mechanics and fuel stations near you and guides you there. GREG only uses it while the app is open.</T>
  <T v="secondary" center style={{ maxWidth: 340 }}>Your phone will ask for permission next.</T>
  <Button title="Continue" onPress={onContinue} style={{ alignSelf: 'stretch' }} />
</View>;
/** Says why there is no location and gives the one step that fixes it. */
export function NoLocation({ problem, why, retry }: { problem: NoFix; why: string; retry: () => void }) {
  const android = Platform.OS === 'android', web = Platform.OS === 'web';
  const open = () => { Linking.openSettings().catch(() => {}); };
  if (problem === 'first') return null;
  const [text, action, go] = {
    ask: [`${why} It's only used while the app is open.`, 'Allow location', retry] as const,
    blocked: web ? [`${why} Allow location for this page in your browser, then try again.`, 'Try again', retry] as const : [`${why} Location is turned off for GREG in your phone's settings.`, 'Open settings', open] as const,
    off: android ? ["Location is switched off on this phone.", 'Turn on location', retry] as const : web ? ['Location is switched off on this device. Switch it on, then try again.', 'Try again', retry] as const
      : ['Location is switched off on this phone. In Settings, open Privacy & Security, then Location Services, and switch it on.', 'Try again', retry] as const,
    rough: [`GREG can only see your approximate area. Directions need your exact position, so turn on ${android ? 'precise location' : 'Precise Location'} for GREG in your phone's settings.`, 'Open settings', open] as const,
    slow: ["We can't find your location yet. It works best outside or near a window.", 'Try again', retry] as const,
  }[problem];
  return <Banner kind="warn" text={text} action={action} onAction={go} />;
}
