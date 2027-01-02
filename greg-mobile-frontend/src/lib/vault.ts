import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
type Crypto = typeof import('expo-crypto');
type Secure = typeof import('expo-secure-store');
/**
 * Where the login is kept. The phone's keychain holds a key, and the login is saved encrypted with it (AES-256-GCM).
 * The login itself is too long for the keychain. Deleting the app deletes the saved login, and a phone backup can't be
 * used to log in somewhere else, because the key never leaves this phone.
 */
const KEY = 'greg.session.key', MARK = 'greg1:';
// Loaded when first needed, so the web version never touches them.
/* eslint-disable @typescript-eslint/no-require-imports */
const crypto = () => require('expo-crypto') as Crypto;
const secure = () => require('expo-secure-store') as Secure;
/* eslint-enable @typescript-eslint/no-require-imports */

async function readKey() {
  const saved = await secure().getItemAsync(KEY);
  return saved ? crypto().AESEncryptionKey.import(saved, 'base64') : null;
}
async function makeKey() {
  const key = await crypto().AESEncryptionKey.generate(crypto().AESKeySize.AES256), store = secure();
  await store.setItemAsync(KEY, await key.encoded('base64'), { keychainAccessible: store.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
  return key;
}
// Plain letters first, because btoa refuses anything beyond Latin-1.
const pack = (text: string) => btoa(encodeURIComponent(text));
const unpack = (packed: string) => decodeURIComponent(atob(packed));

async function write(name: string, value: string): Promise<void> {
  let sealed: string | null = null;
  try { sealed = MARK + (await (await crypto().aesEncryptAsync(pack(value), (await readKey()) ?? (await makeKey()))).combined('base64')); }
  catch { /* No keychain on this phone. Losing the login would cut someone off from their garage, so it is kept the ordinary way. */ }
  await AsyncStorage.setItem(name, sealed ?? value);
}
async function read(name: string): Promise<string | null> {
  const saved = await AsyncStorage.getItem(name);
  if (saved === null) return null;
  // Saved by an older version of GREG. Keep the person logged in, and encrypt it from now on.
  if (!saved.startsWith(MARK)) { await write(name, saved); return saved; }
  const key = await readKey(); // throws when the keychain is briefly locked, so that never looks like being logged out
  if (!key) return null;
  try { return unpack(await crypto().aesDecryptAsync(crypto().AESSealedData.fromCombined(saved.slice(MARK.length)), key, { output: 'base64' })); }
  catch { return null; }
}
/** One at a time, so an older login can never be written over a newer one. */
let queue: Promise<unknown> = Promise.resolve();
const inTurn = <R,>(job: () => Promise<R>): Promise<R> => { const run = queue.then(job); queue = run.catch(() => {}); return run; };
export const vault = Platform.OS === 'web' ? AsyncStorage : {
  getItem: (name: string) => inTurn(() => read(name)),
  setItem: (name: string, value: string) => inTurn(() => write(name, value)),
  removeItem: (name: string) => inTurn(() => AsyncStorage.removeItem(name)),
};
