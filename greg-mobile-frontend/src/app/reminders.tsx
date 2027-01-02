import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, IconTile, Row, T } from '@/components/ui';
import { reminderStatus, requestReminders } from '@/lib/notifications';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
/**
 * The last step before the app opens. It says what the notifications are for, then the phone asks.
 * There is no way round the phone's question here, because app stores don't allow one: people say no in the phone's own popup.
 */
export default function Reminders() {
  const { phase, data, setPrefs } = useGarage(), { colors } = useTheme();
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false);
  const finish = useCallback((allowed: boolean) => { setPrefs({ askedReminders: true, ...(allowed ? { reminders: true } : null) }); router.replace('/'); }, [setPrefs]);
  const ready = phase === 'ready', asked = !!data.prefs.askedReminders;
  useEffect(() => {
    if (!ready) return;
    let here = true;
    if (asked) { router.replace('/'); return; }
    // Someone who already answered the phone, such as after logging out, isn't asked again.
    void reminderStatus().then((s) => { if (!here) return; if (s === 'ask') setShow(true); else finish(s === 'granted'); });
    return () => { here = false; };
  }, [ready, asked, finish]);
  const go = async () => { setBusy(true); finish((await requestReminders()) === 'granted'); };
  if (!show) return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}><View style={{ flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: space.xl }}>
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: space.xl, gap: space.md }}>
      <IconTile name="bell-outline" size={72} />
      <T v="title">Let GREG remind you</T>
      <T tone="textMuted">GREG sends a notification when something needs doing, even when the app is closed.</T>
      <View style={{ marginHorizontal: -space.lg }}>
        <Row first left={<IconTile name="wrench" />} title="Services" detail="When oil, brakes and other parts are due" />
        <Row left={<IconTile name="checkbox-marked-circle-outline" />} title="Your tasks" detail="Insurance, roadworthy and anything you add" />
        <Row left={<IconTile name="calendar-month-outline" />} title="Trips" detail="To check your fuel and tyres before you go" />
      </View>
    </ScrollView>
    <View style={{ gap: space.sm, paddingTop: space.sm, paddingBottom: space.lg }}><T v="secondary" center>Your phone will ask for permission next.</T><Button title="Continue" busy={busy} onPress={() => void go()} /></View>
  </View></SafeAreaView>;
}
