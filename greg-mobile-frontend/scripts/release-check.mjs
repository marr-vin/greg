// Lists what still stops a store release. Run: npm run release-check
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
const read = (f) => JSON.parse(readFileSync(f, 'utf8')), { expo } = read('app.json'), who = read('src/config/publisher.json');
const env = existsSync('.env') ? readFileSync('.env', 'utf8') : '', has = (k) => !!process.env[k] || new RegExp(`^${k}=.+`, 'm').test(env);
// The plain lettering used while the logo is being designed.
const TEMPORARY = { 'assets/icon.png': 'f32a1e2d33483b5c', 'assets/adaptive-icon.png': '8b319e897edfabe0', 'assets/splash-icon.png': '14aded1bae46cf4c' };
const hash = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 16);
const todo = [
  [!!expo.ios?.bundleIdentifier, 'ios.bundleIdentifier is not set in app.json'],
  [!!expo.android?.package, 'android.package is not set in app.json'],
  [!!who.name, 'name (the publisher) is not set in src/config/publisher.json'],
  [/^\S+@\S+\.\S+$/.test(who.email ?? ''), 'email (for support and privacy) is not set in src/config/publisher.json'],
  [/^https:\/\//.test(who.pages ?? ''), 'pages (the address of the public web pages) is not set in src/config/publisher.json'],
  ...Object.entries(TEMPORARY).map(([f, h]) => [hash(f) !== h, `${f} is still the temporary lettering`]),
  [has('EXPO_PUBLIC_SUPABASE_URL') && has('EXPO_PUBLIC_SUPABASE_ANON_KEY'), 'the Supabase settings are missing here (for EAS builds, add them as EAS environment variables)'],
  [has('EXPO_PUBLIC_TILE_URL'), 'map pictures still come from the free community server (EXPO_PUBLIC_TILE_URL)'],
  [has('EXPO_PUBLIC_ROUTE_URL'), 'directions still come from the free community server (EXPO_PUBLIC_ROUTE_URL)'],
].filter(([ok]) => !ok).map(([, text]) => text);
console.log(todo.length ? `Not ready for the stores yet:\n${todo.map((t) => `- ${t}`).join('\n')}\n\nThis only covers what can be checked here. See docs/release-readiness.md for the rest.` : 'Everything that can be checked here is ready. See docs/release-readiness.md for the rest.');
process.exitCode = todo.length ? 1 : 0;
