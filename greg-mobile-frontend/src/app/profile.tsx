import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Confirm } from '@/components/Sheet';
import { BackHeader, Banner, Button, Card, Field, Icon, IconTile, Row, Screen, Segments, T, Toggle } from '@/components/ui';
import { emptyData } from '@/lib/data';
import { allReminders } from '@/lib/reminders';
import { requestReminders, syncReminders, type ReminderAccess } from '@/lib/notifications';
import { displayName } from '@/lib/validate';
import { useAuth } from '@/state/AuthContext';
import { forgetPlaces } from '@/lib/places';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
export default function Profile() {
  const { data, setPrefs, today, update } = useGarage();
  const auth = useAuth(), { colors } = useTheme();
  const letters = data.prefs.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
  const [typed, setName] = useState<string | null>(null), [nameError, setNameError] = useState<string | null>(null), [access, setAccess] = useState<ReminderAccess | null>(null), [wiping, setWiping] = useState(false);
  const name = typed ?? data.prefs.name; // null until edited, so a name that loads late still shows
  const saveName = () => { const bad = name.trim() ? displayName(name) : null; setNameError(bad); if (!bad) setPrefs({ name: name.trim() }); };
  const setReminders = async (on: boolean) => {
    if (!on) { setPrefs({ reminders: false }); setAccess(null); await syncReminders(allReminders({ ...data, prefs: { ...data.prefs, reminders: false } }, today)); return; }
    const answer = await requestReminders();
    setAccess(answer); setPrefs({ reminders: answer === 'granted' });
  };
  const wipe = () => { void syncReminders([]); void forgetPlaces(); void auth.logOut(); update(() => emptyData()); setWiping(false); router.dismissTo('/welcome'); };
  return <Screen header={<BackHeader title="Profile" />}>
    <View style={{ alignItems: 'center', gap: space.md }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.sunken, alignItems: 'center', justifyContent: 'center' }}>{letters ? <T v="headline" accessibilityRole="none" maxFontSizeMultiplier={1.3} style={{ fontSize: 28, lineHeight: 34 }}>{letters}</T> : <Icon name="account-outline" size={40} color={colors.text} />}</View>
      <View><T v="headline" center>{data.prefs.name || 'Welcome to GREG'}</T><T center tone="textMuted">{auth.email ?? 'Not signed in'}</T></View></View>
    <Card title="Appearance"><Segments value={data.prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[{ value: 'system', label: 'Match phone' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} /></Card>
    <Field label="Your name" value={name} onChangeText={(t) => { setName(t); setNameError(null); }} error={nameError} maxLength={40} onSubmitEditing={saveName} right={name.trim() !== data.prefs.name ? <Button kind="plain" title="Save" label="Save name" onPress={saveName} style={{ marginRight: -12 }} /> : undefined} />
    <Card flush title="Account">
      {auth.email ? <><Row first title={auth.email} detail="Signed in" /><Row title="Log out" detail="Your vehicles stay on this phone" left={<Icon name="logout" />} onPress={() => void auth.logOut()} /></>
        : auth.available ? <Row first title="Log in or create an account" right={<Icon name="chevron-right" />} onPress={() => router.push('/login')} /> : <Row first title="No account" detail="Accounts are not connected in this build" />}
      <Row title="GREG Pro" right={<Icon name="chevron-right" />} onPress={() => router.push('/paywall')} />
    </Card>
    <View style={{ gap: space.md }}><Card flush><Row first left={<IconTile name="bell-outline" />} title="Service and task reminders" detail="Sent at 9:00 in the morning" right={<Toggle label="Service and task reminders" value={data.prefs.reminders} onChange={(v) => void setReminders(v)} />} /></Card>
      {access === 'refused' ? <Banner kind="warn" text="Notifications are blocked for GREG. Allow them in your phone's settings, then turn this on again." action="Open settings" onAction={() => { Linking.openSettings().catch(() => {}); }} /> : null}
      {access === 'unsupported' ? <Banner text="This device can't show reminders. They work in the phone app." /> : null}
      {data.prefs.reminders ? <Banner text="GREG can't see your mileage. Update the odometer often so distance reminders stay right." /> : null}
    </View>
    <View style={{ gap: space.md }}><Banner text="Vehicles, service history, tasks, trips and fill-ups are stored on this phone only. Deleting the app deletes them." /><Button kind="secondary" title="Delete everything on this phone" icon="trash-can-outline" onPress={() => setWiping(true)} /></View>
    <Card flush><Row first title="Version" right={<T tone="textMuted" tabular>{Constants.expoConfig?.version ?? "1.0.0"}</T>} /></Card>
    <Confirm open={wiping} title="Delete everything?" body="Every vehicle, service record, task, trip and fill-up on this phone will be deleted. This can't be undone." action="Delete everything" onConfirm={wipe} onClose={() => setWiping(false)} />
  </Screen>;
}
