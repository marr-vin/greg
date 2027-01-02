import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/state/AuthContext';
import type { fakeDb } from './fakeDb';
import { garage, service } from './helpers';
type U = { id: string; email?: string };
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
jest.mock('@/lib/supabase', () => {
  const db = jest.requireActual<{ fakeDb: () => ReturnType<typeof fakeDb> }>('./fakeDb').fakeDb();
  let user: { id: string; email?: string } | null = null, pending = '', n = 0; let heard: ((e: string, s: unknown) => void)[] = [];
  const say = (e: string) => heard.forEach((h) => h(e, user && { user }));
  const enter = (u: { id: string; email?: string }) => { user = u; if (!db.tables.profiles.some((p) => p.id === u.id)) db.tables.profiles.push({ id: u.id, display_name: '', checklist: {}, greg_id: `GREG-000${++n}` }); say('SIGNED_IN'); };
  const auth = {
    onAuthStateChange: (h: (e: string, s: unknown) => void) => { heard.push(h); setTimeout(() => h('INITIAL_SESSION', user && { user }), 0); return { data: { subscription: { unsubscribe: () => { heard = heard.filter((x) => x !== h); } } } }; },
    startAutoRefresh: () => {}, stopAutoRefresh: () => {}, refreshSession: async () => ({ error: null }), getSession: async () => ({ data: { session: user && { user } }, error: null }),
    signInAnonymously: jest.fn(async () => { if (db.state.offline) return { error: { message: 'Network request failed' } }; enter({ id: `guest-${n + 1}` }); return { error: null }; }),
    updateUser: jest.fn(async (p: { email?: string; password?: string }) => { if (p.email === 'taken@example.com') return { data: { user }, error: { message: 'A user with this email address has already been registered' } }; if (p.email) pending = p.email; return { data: { user }, error: null }; }),
    verifyOtp: jest.fn(async ({ token }: { token: string }) => { if (token !== '123456') return { error: { message: 'Token has expired or is invalid' } }; user = { ...user!, email: pending }; say('USER_UPDATED'); return { error: null }; }),
    signInWithPassword: jest.fn(async ({ email }: { email: string }) => { if (email !== 'ama@example.com') return { error: { message: 'Invalid login credentials' } }; enter({ id: 'ama', email }); return { error: null }; }),
    signOut: jest.fn(async () => { user = null; say('SIGNED_OUT'); return { error: null }; }),
  };
  return { supabase: { auth, from: db.from, rpc: jest.fn(async () => { if (db.state.offline) return { error: { message: 'Network request failed' } }; const id = user!.id; for (const t of Object.keys(db.tables)) db.tables[t] = db.tables[t].filter((r) => r.user_id !== id && r.id !== id); return { error: null }; }), fake: db, reset: () => { user = null; n = 0; heard = []; db.state.offline = false; db.state.hold = false; for (const t of Object.keys(db.tables)) db.tables[t] = []; }, as: (u: U | null) => { user = u; } } };
});
const server = supabase as unknown as { fake: ReturnType<typeof fakeDb>; reset: () => void; auth: Record<string, jest.Mock>; rpc: jest.Mock };
/** In small steps, because React only updates the screen between them. */
const settle = async (ms = 50) => { for (let left = ms; left > 0; left -= 250) await act(async () => { await jest.advanceTimersByTimeAsync(Math.min(250, left)); }); };
const type = (label: string, text: string) => fireEvent.changeText(screen.getAllByLabelText(label).at(-1)!, text);
const press = async (label: string | RegExp) => { await fireEvent.press(screen.getAllByLabelText(label).at(-1)!); await settle(); };
const saved = async () => JSON.parse((await AsyncStorage.getItem('greg.data.v1'))!) as ReturnType<typeof garage>;
const open = async (data?: ReturnType<typeof garage>, url = '/', hold = false) => { server.reset(); server.fake.state.hold = hold; await AsyncStorage.clear(); if (data) await AsyncStorage.setItem('greg.data.v1', JSON.stringify(data)); await renderRouter('./src/app', { initialUrl: url }); await settle(3000); };
/** Nobody should ever see an account ID on a page. */
const noIds = () => { expect(screen.queryByText(/GREG ID/i)).toBeNull(); expect(screen.queryByText(/GREG-0|guest-\d|[0-9a-f]{8}-[0-9a-f]{4}-/i)).toBeNull(); };
beforeEach(() => jest.clearAllMocks());

test('a new person gets an ID without typing anything', async () => {
  await open(); expect(server.auth.signInAnonymously).not.toHaveBeenCalled();
  await press('Get started'); await settle(3000); expect(screen.getByText('Add your vehicle')).toBeTruthy(); expect(server.auth.signInAnonymously).toHaveBeenCalledTimes(1);
  await press(/profile/i); await settle(); noIds(); expect(screen.getByText('Add your email')).toBeTruthy();
});
test('a garage already on the phone is saved under the new ID', async () => {
  await open(garage({ services: [service('battery', '2026-01-01', 1000)] }));
  expect(server.fake.tables.vehicles).toHaveLength(1); expect(server.fake.tables.maintenance_history).toHaveLength(1); expect(server.fake.tables.vehicles[0].user_id).toBe('guest-1');
});
test('with no connection the app still works, and the ID comes later', async () => {
  await open(garage()); server.reset(); server.fake.state.offline = true; await AsyncStorage.clear(); await AsyncStorage.setItem('greg.data.v1', JSON.stringify(garage()));
  await renderRouter('./src/app', { initialUrl: '/' }); await settle(3000); expect(screen.getByText(/Toyota Corolla/)).toBeTruthy(); expect(server.fake.tables.vehicles).toHaveLength(0);
  server.fake.state.offline = false; await settle(31000); await settle(3000); expect(server.fake.tables.vehicles).toHaveLength(1);
});
test('the email prompt can be skipped, and stays skipped', async () => {
  await open(garage()); expect(screen.getByText('Keep your garage safe')).toBeTruthy(); await press('Not now'); expect(screen.queryByText('Keep your garage safe')).toBeNull(); expect((await saved()).prefs.emailLater).toBe(true);
});
test('linking an email keeps the same ID and garage', async () => {
  await open(garage()); await press('Add your email'); await settle(); await type('Email', 'ama@new.com'); await type('Choose a password', 'short'); await press('Send code'); expect(screen.getByText('Use at least 8 characters')).toBeTruthy(); expect(server.auth.updateUser).not.toHaveBeenCalled();
  await type('Choose a password', 'long enough'); await press('Send code'); await type('Code', '999999'); await press('Verify'); expect(screen.getByText(/code is wrong/)).toBeTruthy();
  await type('Code', '123456'); await press('Verify'); await settle(3000); expect(server.auth.verifyOtp).toHaveBeenLastCalledWith({ email: 'ama@new.com', token: '123456', type: 'email_change' }); expect(server.auth.updateUser).toHaveBeenLastCalledWith({ password: 'long enough' });
  expect(screen.getByText('ama@new.com')).toBeTruthy(); noIds(); expect(server.fake.tables.vehicles.map((v) => v.user_id)).toEqual(['guest-1']);
});
test('an email that is taken says so', async () => {
  await open(garage(), '/signup'); await type('Email', 'taken@example.com'); await type('Choose a password', 'long enough'); await press('Send code'); expect(screen.getByText(/already has an account/)).toBeTruthy();
});
test('logging in adds this phone\'s garage to the account, and logging out clears the phone but not the account', async () => {
  await open(garage(), '/login'); const first = server.fake.tables.vehicles[0].id; await type('Email', 'ama@example.com'); await type('Password', 'whatever'); await press('Log in'); await settle(3000);
  const mine = server.fake.tables.vehicles.filter((v) => v.user_id === 'ama'); expect(mine).toHaveLength(1); expect(mine[0].id).not.toBe(first);
  await press(/profile/i); await settle(); server.fake.state.offline = true; await press(/^Log out/); await press('Log out'); await settle(3000); expect(screen.getByText(/aren't saved online yet/)).toBeTruthy(); expect((await saved()).vehicles).toHaveLength(1);
  server.fake.state.offline = false; await press(/^Log out/); await press('Log out'); await settle(3000); expect((await saved()).vehicles).toHaveLength(0); expect(server.fake.tables.vehicles.filter((v) => v.user_id === 'ama')).toHaveLength(1); expect(screen.getByText('Get started')).toBeTruthy();
});
test('someone else logging in on the same phone never receives the first person\'s garage', async () => {
  server.reset(); await AsyncStorage.clear(); await AsyncStorage.setItem('greg.data.v1', JSON.stringify(garage())); await AsyncStorage.setItem('greg.sync.v1', JSON.stringify({ userId: 'kofi', base: null, gregId: 'X', guest: false }));
  await renderRouter('./src/app', { initialUrl: '/login' }); await settle(3000); expect(server.auth.signInAnonymously).not.toHaveBeenCalled();
  await type('Email', 'ama@example.com'); await type('Password', 'x'); await press('Log in'); await settle(3000);
  expect(server.fake.tables.vehicles).toHaveLength(0); expect((await saved()).vehicles).toHaveLength(0); expect(await AsyncStorage.getItem('greg.data.account.kofi')).toContain('Corolla');
});
test('losing the saved garage never deletes it online', async () => {
  await open(garage()); const base = await AsyncStorage.getItem('greg.sync.v1'); expect(server.fake.tables.vehicles).toHaveLength(1);
  await AsyncStorage.setItem('greg.data.v1', '{broken'); await AsyncStorage.setItem('greg.sync.v1', base!); await renderRouter('./src/app', { initialUrl: '/' }); await settle(3000);
  expect(server.fake.tables.vehicles).toHaveLength(1); expect((await saved()).vehicles).toHaveLength(1);
});
test('an account without an email can be deleted too, here and online', async () => {
  await open(garage(), '/profile'); await press('Delete my account'); await press('Delete my account'); await settle(3000);
  expect(server.rpc).toHaveBeenCalledWith('delete_my_account'); expect(server.fake.tables.vehicles).toHaveLength(0); expect((await saved()).vehicles).toHaveLength(0);
});
test('with no connection, deleting the account says so and keeps everything', async () => {
  await open(garage(), '/profile'); expect(screen.queryByText(/Delete everything/)).toBeNull(); server.fake.state.offline = true; await press('Delete my account'); await press('Delete my account'); await settle(2000);
  expect(screen.getByText(/Can't reach the server/)).toBeTruthy(); expect((await saved()).vehicles).toHaveLength(1); expect(server.fake.tables.vehicles).toHaveLength(1);
});
test('logging in while the guest garage is still being sent keeps the garage', async () => {
  await open(garage(), '/login', true); expect(server.auth.signInAnonymously).toHaveBeenCalledTimes(1); expect(server.fake.tables.vehicles).toHaveLength(0);
  await type('Email', 'ama@example.com'); await type('Password', 'x'); await press('Log in'); server.fake.state.hold = false; await settle(4000);
  expect((await saved()).vehicles).toHaveLength(1); expect(await AsyncStorage.getItem('greg.data.account.guest-1')).toBeNull(); expect(server.fake.tables.vehicles.filter((v) => v.user_id === 'ama')).toHaveLength(1);
});
test('logging out does not quietly make a new ID', async () => {
  await open(garage(), '/login'); await type('Email', 'ama@example.com'); await type('Password', 'x'); await press('Log in'); await settle(3000); server.auth.signInAnonymously.mockClear();
  await press(/profile/i); await press(/^Log out/); await press('Log out'); await settle(4000); expect(server.auth.signInAnonymously).not.toHaveBeenCalled();
});
test('when an email login runs out, the app asks to log in again and keeps the garage', async () => {
  server.reset(); await AsyncStorage.clear(); await AsyncStorage.setItem('greg.data.v1', JSON.stringify(garage())); await AsyncStorage.setItem('greg.sync.v1', JSON.stringify({ userId: 'ama', base: null, gregId: 'X', guest: false }));
  await renderRouter('./src/app', { initialUrl: '/profile' }); await settle(3000); expect(screen.queryByText('Add your email')).toBeNull(); await press(/^Log in again/); await settle();
  await type('Email', 'ama@example.com'); await type('Password', 'x'); await press('Log in'); await settle(3000); expect((await saved()).vehicles).toHaveLength(1); expect(server.fake.tables.vehicles).toHaveLength(1);
});
test('if the password is refused after the code, trying again does not need a new code', async () => {
  await open(garage(), '/signup'); await type('Email', 'ama@new.com'); await type('Choose a password', 'long enough'); await press('Send code'); await type('Code', '123456');
  server.auth.updateUser.mockImplementationOnce(async () => ({ data: {}, error: { message: 'Network request failed' } })); await press('Verify'); await settle(500); expect(screen.getByText(/Can't reach/)).toBeTruthy();
  const codes = server.auth.verifyOtp.mock.calls.length; await press('Verify'); await settle(3000); expect(server.auth.verifyOtp.mock.calls.length).toBe(codes); expect(screen.getByText('ama@new.com')).toBeTruthy();
});
test('clearing the phone during a save does not bring the old account back', async () => {
  await open(undefined, '/login'); server.fake.state.hold = true;
  await type('Email', 'ama@example.com'); await type('Password', 'x'); await press('Log in'); await settle(3000); await press(/profile/i); await settle(); await type('Your name', 'Ama'); await press('Save name'); await settle(3000);
  await press('Delete my account'); await press('Delete my account'); await settle(1000); server.fake.state.hold = false; await settle(4000); expect(await AsyncStorage.getItem('greg.sync.v1')).toBeNull();
});
test('server messages are put in plain words', () => {
  expect(friendlyError('Invalid login credentials')).toBe('That email and password do not match.'); expect(friendlyError('Network request failed')).toMatch(/connection/); expect(friendlyError('Token has expired or is invalid')).toMatch(/code/);
  expect(friendlyError('duplicate key value violates unique constraint "users_pkey" in schema auth')).toBe('Something went wrong. Try again in a moment.'); expect(friendlyError('Password should contain at least one character of each')).toMatch(/stronger/);
});

test('logging out leaves nothing of anyone behind on the phone', async () => {
  await open(garage(), '/login'); expect(screen.getByText(/adds the vehicles on this phone to that account/)).toBeTruthy(); await type('Email', 'ama@example.com'); await type('Password', 'x'); await press('Log in'); await settle(3000);
  await AsyncStorage.setItem('greg.data.account.kofi', 'Kofi private'); await AsyncStorage.setItem('greg.data.damaged', 'Ama private'); await AsyncStorage.setItem('greg.places.v1', 'where Ama was');
  await press(/profile/i); noIds(); await press(/^Log out/); await press('Log out'); await settle(3000);
  const left = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()); expect(JSON.stringify(left)).not.toMatch(/private|where Ama|Corolla|kofi/); expect(await AsyncStorage.getItem('greg.sync.v1')).toBeNull();
});
test('a weak or oversized new password is refused before it is sent', async () => {
  await open(garage(), '/signup'); await type('Email', 'ama@new.com');
  for (const bad of ['password1', '12345678', 'aaaaaaaa', 'x'.repeat(30) + 'yz'.repeat(30), 'ama@new.com']) { await type('Choose a password', bad); await press('Send code'); }
  await type('Email', 'ama@@new'); await type('Choose a password', 'three random words'); await press('Send code'); expect(screen.getByText(/Enter an email address like/)).toBeTruthy(); expect(server.auth.updateUser).not.toHaveBeenCalled();
});
