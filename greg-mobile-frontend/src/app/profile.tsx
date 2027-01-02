import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Confirm } from '@/components/Sheet';
import { BackHeader, Banner, Button, Card, Field, Icon, IconTile, Row, Screen, Segments, T, Toggle } from '@/components/ui';
import { allReminders } from '@/lib/reminders';
import { requestReminders, syncReminders, type ReminderAccess } from '@/lib/notifications';
import { displayName } from '@/lib/validate';
import { useAuth } from '@/state/AuthContext';
import { forgetPlaces } from '@/lib/places';
import { useSync, type SyncState } from '@/state/SyncProvider';
import { useGarage } from '@/state/GarageStore';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
const SAVED: Record<SyncState, string> = { off: 'Signed in', syncing: 'Saving online', saved: 'Everything is saved online', waiting: 'Will save online when you are connected' };
export default function Profile() {
  const { data, setPrefs, today } = useGarage();
  const auth = useAuth(), sync = useSync(), { colors } = useTheme();
  const letters = data.prefs.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
  const [typed, setName] = useState<string | null>(null), [nameError, setNameError] = useState<string | null>(null), [access, setAccess] = useState<ReminderAccess | null>(null), [wiping, setWiping] = useState(false), [leaving, setLeaving] = useState(false), [deleting, setDeleting] = useState(false), [leaveError, setLeaveError] = useState<string | null>(null);
  const name = typed ?? data.prefs.name; // null until edited, so a name that loads late still shows
  const saveName = () => { const bad = name.trim() ? displayName(name) : null; setNameError(bad); if (!bad) setPrefs({ name: name.trim() }); };
  const setReminders = async (on: boolean) => {
    if (!on) { setPrefs({ reminders: false }); setAccess(null); await syncReminders(allReminders({ ...data, prefs: { ...data.prefs, reminders: false } }, today)); return; }
    const answer = await requestReminders();
    setAccess(answer); setPrefs({ reminders: answer === 'granted' });
  };
  const email = auth.user?.email ?? null, guest = !!auth.user?.guest;
  // With no email there is no way back in, so clearing the phone also deletes what is saved online.
  const wipe = async (account: boolean) => {
    setWiping(false); setDeleting(false);
    const problem = await sync.erase(account); setLeaveError(problem);
    if (!problem) { void syncReminders([]); void forgetPlaces(); router.dismissTo('/welcome'); }
  };
  const leave = async () => { setLeaving(false); const problem = await sync.logOut(); setLeaveError(problem); if (!problem) router.dismissTo('/welcome'); };
  return <Screen header={<BackHeader title="Profile" />}>
    <View style={{ alignItems: 'center', gap: space.md }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.sunken, alignItems: 'center', justifyContent: 'center' }}>{letters ? <T v="headline" accessibilityRole="none" maxFontSizeMultiplier={1.3} style={{ fontSize: 28, lineHeight: 34 }}>{letters}</T> : <Icon name="account-outline" size={40} color={colors.text} />}</View>
      <View><T v="headline" center>{data.prefs.name || 'Welcome to GREG'}</T>{sync.gregId ? <T center tone="textMuted" selectable>{`GREG ID ${sync.gregId}`}</T> : <T center tone="textMuted">{auth.available ? 'Your GREG ID appears once you are online' : 'Not signed in'}</T>}</View></View>
    <Card title="Appearance"><Segments value={data.prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[{ value: 'system', label: 'Match phone' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} /></Card>
    <Field label="Your name" value={name} onChangeText={(t) => { setName(t); setNameError(null); }} error={nameError} maxLength={40} onSubmitEditing={saveName} right={name.trim() !== data.prefs.name ? <Button kind="plain" title="Save" label="Save name" onPress={saveName} style={{ marginRight: -12 }} /> : undefined} />
    <Card flush title="Account">
      {email ? <><Row first title={email} detail={SAVED[sync.state]} /><Row title="Log out" detail="Your vehicles stay saved online" left={<Icon name="logout" />} onPress={() => setLeaving(true)} /></>
        : sync.expired ? <Row first title="Log in again" detail="Your garage is on this phone. Log in to keep saving it online" right={<Icon name="chevron-right" />} onPress={() => router.push('/login')} />
        : auth.available ? <><Row first title="Add your email" detail="Optional. Gets your garage back on a new phone" right={<Icon name="chevron-right" />} onPress={() => router.push('/signup')} /><Row title="Log in to another account" right={<Icon name="chevron-right" />} onPress={() => router.push('/login')} /></> : <Row first title="No account" detail="Accounts are not connected in this build" />}
      <Row title="GREG Pro" right={<Icon name="chevron-right" />} onPress={() => router.push('/paywall')} />
    </Card>
    {leaveError ? <Banner kind="warn" text={leaveError} /> : null}
    <View style={{ gap: space.md }}><Card flush><Row first left={<IconTile name="bell-outline" />} title="Service and task reminders" detail="Sent at 9:00 in the morning" right={<Toggle label="Service and task reminders" value={data.prefs.reminders} onChange={(v) => void setReminders(v)} />} /></Card>
      {access === 'refused' ? <Banner kind="warn" text="Notifications are blocked for GREG. Allow them in your phone's settings, then turn this on again." action="Open settings" onAction={() => { Linking.openSettings().catch(() => {}); }} /> : null}
      {access === 'unsupported' ? <Banner text="This device can't show reminders. They work in the phone app." /> : null}
      {data.prefs.reminders ? <Banner text="GREG can't see your mileage. Update the odometer often so distance reminders stay right." /> : null}
    </View>
    <View style={{ gap: space.md }}><Banner text={email ? 'Your vehicles and records are saved online in your account, and on this phone.' : guest ? 'Your vehicles and records are saved online under your GREG ID. Without an email, you can only open them on this phone.' : 'Vehicles, service history, tasks, trips and fill-ups are stored on this phone only. Deleting the app deletes them.'} /><Button kind="secondary" title="Delete everything on this phone" icon="trash-can-outline" onPress={() => setWiping(true)} />{email ? <Button kind="plain" title="Delete my account" onPress={() => setDeleting(true)} /> : null}</View>
    <Card flush><Row first title="Version" right={<T tone="textMuted" tabular>{Constants.expoConfig?.version ?? "1.0.0"}</T>} />
      <Row title="Car list" detail="Vehicle data by VehiclesDB (CC BY 4.0), with data from NHTSA" right={<Icon name="open-in-new" />} onPress={() => { Linking.openURL('https://vehiclesdb.com').catch(() => {}); }} /></Card>
    <Confirm open={leaving} title="Log out?" body="Your vehicles are saved online and will be removed from this phone. Log in again to get them back." action="Log out" onConfirm={() => void leave()} onClose={() => setLeaving(false)} />
    <Confirm open={wiping} title="Delete everything?" body={email || sync.expired ? 'This clears GREG from this phone and logs you out. What is already saved online stays in your account.' : "Every vehicle, service record, task, trip and fill-up will be deleted. This can't be undone."} action="Delete everything" onConfirm={() => void wipe(guest)} onClose={() => setWiping(false)} />
    <Confirm open={deleting} title="Delete your account?" body="Your account and everything saved in it will be deleted, here and online. This can't be undone." action="Delete my account" onConfirm={() => void wipe(true)} onClose={() => setDeleting(false)} />
  </Screen>;
}
