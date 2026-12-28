import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/state/AuthContext';
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: {
  onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe() {} } } })), startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn(),
  signUp: jest.fn(async () => ({ data: { session: null }, error: null })), verifyOtp: jest.fn(async () => ({ error: null })), signInWithPassword: jest.fn(async () => ({ error: { message: 'Invalid login credentials' } })),
} } }));
const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(50); });
const type = (label: string, text: string) => fireEvent.changeText(screen.getAllByLabelText(label).at(-1)!, text);
const press = async (label: string) => { await fireEvent.press(screen.getAllByLabelText(label).at(-1)!); await settle(); };
test('sign up, enter the code, land in the garage', async () => {
  await AsyncStorage.clear(); await renderRouter('./src/app', { initialUrl: '/' }); await settle();
  await press('Create an account'); await type('Your name', 'Ama'); await type('Email', 'ama@example.com'); await type('Password', 'short'); await press('Create account');
  expect(screen.getByText('Use at least 8 characters')).toBeTruthy(); expect(supabase!.auth.signUp).not.toHaveBeenCalled();
  await type('Password', 'long enough'); await press('Create account');
  await type('Code', '123456'); await press('Verify');
  expect(supabase!.auth.verifyOtp).toHaveBeenCalledWith({ email: 'ama@example.com', token: '123456', type: 'signup' });
  expect(screen.getByText('Add your vehicle')).toBeTruthy();
});
test('server messages are put in plain words', () => {
  expect(friendlyError('Invalid login credentials')).toBe('That email and password do not match.'); expect(friendlyError('Network request failed')).toMatch(/connection/); expect(friendlyError('Token has expired or is invalid')).toMatch(/code/);
});
