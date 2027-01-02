import Constants from 'expo-constants';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { BackHeader, Banner, Card, Icon, IconTile, Row, Screen, T } from '@/components/ui';
import { PUBLISHER } from '@/lib/publisher';
import { space } from '@/theme/tokens';
const ANSWERS: [string, string][] = [
  ['How does GREG know my odometer?', "It's an estimate, worked out from how much fuel you buy and how long you've had the car. To correct it, open Garage, tap Odometer and type what your dashboard shows."],
  ["I'm not getting reminders", "Open your phone's settings, find GREG and allow notifications. Then check that the task or trip has a reminder, or that Service reminders is on in Profile. Some Android phones delay reminders to save battery."],
  ["The map can't find me", "Check that location is switched on for your phone and allowed for GREG. Outside, it usually takes a few seconds. You can also choose a town instead."],
  ['A garage or fuel station is wrong or missing', 'Places come from OpenStreetMap, which anyone can correct. Tap "fix the map" in the corner of the map. Our list is refreshed every week.'],
  ['How do I move to a new phone?', 'Add your email in Profile on your old phone. On the new one, tap "I already have an account" and log in. Without an email, a garage can only be opened on the phone it was made on.'],
  ['Does GREG work without internet?', 'Yes. Your garage, reminders and every emergency guide work with no signal. The map, directions and VIN lookup need internet.'],
  ['How do I delete my account?', 'Open Profile and tap Delete my account, near the bottom. Everything is deleted straight away and can\'t be brought back.'],
];
export default function Help() {
  const [open, setOpen] = useState<string | null>(null), [failed, setFailed] = useState(false);
  const email = PUBLISHER.email, about = `\n\n\nGREG ${Constants.expoConfig?.version ?? ''}, ${Platform.OS} ${Platform.Version ?? ''}`;
  return <Screen header={<BackHeader title="Help" />}>
    <Card flush>{ANSWERS.map(([q, a], i) => <View key={q}>
      <Row first={i === 0} title={q} state={{ expanded: open === q }} onPress={() => setOpen(open === q ? null : q)} right={<Icon name={open === q ? 'chevron-up' : 'chevron-down'} />} />
      {open === q ? <T tone="textMuted" style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>{a}</T> : null}</View>)}</Card>
    {email ? <View style={{ gap: space.md }}><Card flush><Row first left={<IconTile name="email-outline" />} title="Write to us" detail={email} right={<Icon name="chevron-right" />}
      onPress={() => { setFailed(false); Linking.openURL(`mailto:${email}?subject=${encodeURIComponent('GREG help')}&body=${encodeURIComponent(about)}`).catch(() => setFailed(true)); }} /></Card>
      {failed ? <Banner kind="warn" text={`This phone has no email app set up. Write to ${email} from any email account.`} /> : null}</View> : null}
  </Screen>;
}
