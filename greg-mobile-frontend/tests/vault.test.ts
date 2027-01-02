import AsyncStorage from '@react-native-async-storage/async-storage';
import { webcrypto } from 'node:crypto';
import { vault } from '@/lib/vault';
// The package's own browser version stands in for the phone's. It has the same calls, and encrypts for real.
jest.mock('expo-crypto', () => { Object.defineProperty(globalThis, 'crypto', { value: jest.requireActual('node:crypto').webcrypto, configurable: true }); return jest.requireActual('../node_modules/expo-crypto/build/aes/index.js'); });
jest.mock('../node_modules/expo-crypto/build/aes/ExpoCryptoAES', () => jest.requireActual('../node_modules/expo-crypto/build/aes/ExpoCryptoAES.web.js'));
const mockChain = new Map<string, string>(); let mockLocked = false, mockBroken = false;
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (k: string) => { if (mockLocked || mockBroken) throw new Error('locked'); return mockChain.get(k) ?? null; },
  setItemAsync: async (k: string, v: string) => { if (mockBroken) throw new Error('none'); mockChain.set(k, v); },
}));
const NAME = 'sb-auth-token', LOGIN = JSON.stringify({ access_token: 'secret-token', refresh_token: 'r', user: { email: 'ama@example.com', name: 'Ɛkua 🚗' } });
beforeEach(async () => { await AsyncStorage.clear(); mockChain.clear(); mockLocked = false; mockBroken = false; expect(webcrypto).toBeTruthy(); });

test('the login is saved encrypted and comes back the same', async () => {
  await vault.setItem(NAME, LOGIN); const raw = (await AsyncStorage.getItem(NAME))!;
  expect(raw).toMatch(/^greg1:/); expect(raw).not.toContain('secret'); expect(atob(raw.slice(6))).not.toContain('secret'); expect(await vault.getItem(NAME)).toBe(LOGIN);
  await vault.setItem(NAME, LOGIN); expect(await AsyncStorage.getItem(NAME)).not.toBe(raw); // never the same twice
  await vault.removeItem(NAME); expect(await vault.getItem(NAME)).toBeNull();
});
test('someone already logged in stays logged in, and is encrypted from then on', async () => {
  await AsyncStorage.setItem(NAME, LOGIN); expect(await vault.getItem(NAME)).toBe(LOGIN); expect(await AsyncStorage.getItem(NAME)).toMatch(/^greg1:/); expect(await vault.getItem(NAME)).toBe(LOGIN);
});
test('copied to another phone, or changed, it is useless', async () => {
  await vault.setItem(NAME, LOGIN); const raw = (await AsyncStorage.getItem(NAME))!;
  await AsyncStorage.setItem(NAME, raw.slice(0, -6) + 'AAAAA='); expect(await vault.getItem(NAME)).toBeNull();
  await AsyncStorage.setItem(NAME, raw); mockChain.clear(); expect(await vault.getItem(NAME)).toBeNull();
});
test('a locked keychain is an error, never "nobody is logged in"', async () => {
  await vault.setItem(NAME, LOGIN); mockLocked = true; await expect(vault.getItem(NAME)).rejects.toThrow('locked'); mockLocked = false; expect(await vault.getItem(NAME)).toBe(LOGIN);
});
test('the newest login wins, and a phone with no keychain can still log in', async () => {
  await Promise.all([vault.setItem(NAME, 'old'.repeat(5000)), vault.setItem(NAME, 'new')]); expect(await vault.getItem(NAME)).toBe('new');
  mockChain.clear(); await AsyncStorage.clear(); mockBroken = true; await vault.setItem(NAME, LOGIN); expect(await vault.getItem(NAME)).toBe(LOGIN);
});
