import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Linking } from 'react-native';
import { Crash } from '@/components/Crash';
import legal from '@/data/legal.json';
import { push } from '@/lib/nav';
import { PUBLISHER, readLegal } from '@/lib/publisher';
import { inTime } from '@/lib/supabase';
import { car, garage } from './helpers';
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
jest.setTimeout(20000);
const N = jest.mocked(Notifications);
const settle = (ms = 50) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const press = async (label: string | RegExp) => { await fireEvent.press(screen.getAllByLabelText(label).at(-1)!); await settle(); };
const saved = async () => JSON.parse((await AsyncStorage.getItem('greg.data.v1'))!) as ReturnType<typeof garage>;
async function open(url: string, data: unknown = garage()) { await AsyncStorage.clear(); if (data) await AsyncStorage.setItem('greg.data.v1', JSON.stringify(data)); const app = await renderRouter('./src/app', { initialUrl: url }); await settle(); return app; }
afterEach(async () => { await cleanup(); Object.assign(PUBLISHER, { name: null, email: null }); });

describe('privacy policy and terms', () => {
  test('nothing half-written ever shows, with or without our details', () => {
    for (const id of ['privacy', 'terms'] as const) for (const who of [{ name: null, email: null, pages: null }, { name: 'Ama Ltd', email: 'help@ama.test', pages: null }]) {
      const d = readLegal(id, who), text = JSON.stringify(d); expect(text).not.toMatch(/[{}]publisher|\{email|null|undefined|TODO/i);
      expect(d.sections.some((s) => s.title === 'Contact')).toBe(!!who.email); if (who.email) { expect(text).toContain('help@ama.test'); expect(d.intro).toContain('Ama Ltd'); }
    }
  });
  test('the policy names everyone the app sends information to', () => { const text = JSON.stringify(legal.privacy); for (const name of ['Supabase', 'OpenStreetMap', 'FOSSGIS', 'Project OSRM', 'Private.coffee', 'dresel.systems', 'NHTSA']) expect(text).toContain(name); });
  test('both can be read before starting, and from Profile', async () => {
    await open('/', null); await fireEvent.press(screen.getByText('Privacy policy')); await settle(); expect(screen.getByText('The short version')).toBeTruthy();
    await cleanup(); await open('/profile'); await press('Terms of use'); expect(screen.getByText('Estimates and general guidance')).toBeTruthy();
  });
});
test('Help offers an email only when there is one, and copes with no email app', async () => {
  await open('/help'); await press("I'm not getting reminders"); expect(screen.getByText(/allow notifications/)).toBeTruthy(); expect(screen.queryByText('Write to us')).toBeNull(); await cleanup();
  Object.assign(PUBLISHER, { email: 'help@ama.test' }); const mail = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('none'));
  await open('/help'); await press(/^Write to us/); expect(mail.mock.calls[0][0]).toMatch(/^mailto:help@ama\.test\?subject=GREG%20help/); expect(screen.getByText(/no email app set up/)).toBeTruthy(); mail.mockRestore();
});
test('a broken screen can be tried again, and a dead link leads home', async () => {
  const retry = jest.fn(async () => {}); await render(<Crash error={new Error('x')} retry={retry} />); await fireEvent.press(screen.getByText('Try again')); expect(retry).toHaveBeenCalled(); await cleanup();
  await open('/no/such/page'); expect(screen.getByText("That page isn't here")).toBeTruthy(); await press('Go to my garage'); expect(screen.getByText('Your tasks')).toBeTruthy();
});
test('two quick taps open a page once', async () => {
  const app = await open('/profile'); const row = screen.getByLabelText('Help'); await act(async () => { push('/help'); push('/help'); }); await settle(); void row;
  expect(app.getPathname()).toBe('/help'); await press('Go back'); expect(app.getPathname()).toBe('/profile');
});
test('tapping a reminder opens its page, even when it started the app', async () => {
  const tap = (go: unknown) => ({ notification: { request: { content: { data: { go } } } } }) as never;
  N.getLastNotificationResponse.mockReturnValueOnce(tap('/vitals')); const app = await open('/'); await settle(); expect(app.getPathname()).toBe('/vitals');
  const heard = N.addNotificationResponseReceivedListener.mock.calls.at(-1)![0]; await act(async () => { heard(tap('/fuel')); }); await settle(); expect(app.getPathname()).toBe('/fuel');
  await act(async () => { heard(tap('https://bad.test')); }); await settle(); expect(app.getPathname()).toBe('/fuel');
});
test('a task can be changed, and is only deleted after asking', async () => {
  await open('/', garage({ vehicles: [car()], tasks: [{ id: 't', vehicleId: 'v1', title: 'Insurance', due: null, done: false }] }));
  await press('Edit Insurance'); await fireEvent.changeText(screen.getByLabelText('Task'), 'Renew insurance'); await press('Save task'); expect((await saved()).tasks).toMatchObject([{ id: 't', title: 'Renew insurance', done: false }]);
  await press('Edit Renew insurance'); await press('Delete task'); expect(screen.getByText('Delete this task?')).toBeTruthy(); expect((await saved()).tasks).toHaveLength(1); await press('Delete task'); expect((await saved()).tasks).toEqual([]);
});
test('a dead connection gives up instead of waiting for ever', async () => {
  jest.useFakeTimers(); const never = ((_u: unknown, i: RequestInit) => new Promise((_ok, no) => { i.signal!.addEventListener('abort', () => no(new Error('Aborted'))); })) as unknown as typeof fetch;
  const wait = expect(inTime(1000, never)('https://x.test')).rejects.toThrow(/Network request failed/); await jest.advanceTimersByTimeAsync(1001); await wait;
  const mine = new AbortController(), other = expect(inTime(1000, never)('https://x.test', { signal: mine.signal })).rejects.toThrow('Aborted'); mine.abort(); await other;
});
