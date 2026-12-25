# GREG backend guide

The backend is GREG's existing Supabase project plus one upgrade script, `supabase/migrations/20261225220000_greg_upgrade.sql`. The mobile app talks to it through `backend/src/supabase-service.js`.

**Status:** tested on a rebuilt copy of the live database (Postgres 16; the live project runs 17). **Not applied to the live project yet.** The app service needs the upgrade, so it will not fully work until then.

## What the upgrade changes

| Area | Change |
| --- | --- |
| Security | Users can no longer change their own plan. Signed-out visitors can read only shared content. Records must belong to the same user as their vehicle |
| Dates | Adds `last_checked_on`, a real date filled from the old text (day/month/year). The old column stays |
| Due status | Adds `vehicle_vitals_status`, using the original thresholds. The worse of distance and date wins |
| Components | Adds `maintenance_components`: the mobile app's 18, plus 6 found only in the web app |
| Fuel | Adds `fuel_records`, because no fuel table existed |
| Actions | Adds `create_vehicle` and `log_service`, which fully succeed or change nothing |
| Validation | Rejects falling odometers, future service dates and impossible values |
| Content | Repairs "Citroën" and removes the placeholder towing number |

It deletes no table, column or row. It runs as one transaction, so a failure leaves everything as it was.

## Connect the mobile app

Copy the project URL and the publishable (or anon) key into the app's `.env`. Never put a secret or `service_role` key in the app.

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

```js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { createSupabaseGregService } from '../backend/src/supabase-service';

export const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
export const greg = createSupabaseGregService({ supabase });
```

Adjust the path to where the app lives. If Expo cannot import from outside the app folder, set Metro's `watchFolders`, or copy `supabase-service.js` and `greg-service.js` into the app.

## Which calls each screen uses

Sign-up, login, verification and password reset come from Supabase: `supabase.auth.signUp`, `signInWithPassword`, `verifyOtp`, `resetPasswordForEmail`. Pass the name as `options: { data: { display_name } }`.

| Screen | Calls on `greg` |
| --- | --- |
| Garage | `getVehicles`, `createVehicle(details, habits, history)`, `updateVehicle`, `deleteVehicle`, `getCatalogue({ onlyGhana })`, `decodeVin` |
| Vitals | `getVitals`, `saveInspection`, `logService`, `getServiceHistory` |
| Fuel | `getFuelRecords`, `addFuelRecord({ distance_km, fuel_litres, notes })`, `deleteFuelRecord`, `predictFuel({ distance_km, from, to })` |
| Tasks | `getTasks`, `createTask`, `updateTask`, `deleteTask` |
| Emergency | `getEmergencyGuides`, plus the 19 guides in `backend/data/greg-rules.json` |
| Mechanics | `getNearbyPlaces(lat, lng)` |
| Profile | `getProfileOverview`, `getProfile`, `updateProfile`, `getDrivingHabits`, `saveDrivingHabits` |

Most calls take the vehicle's `id` first. Failed calls throw an `Error` with a message.

## Still needs a decision

- **Seven components have no interval**: safety and airbags, steering and suspension, lights, wheel alignment, alternator and starter, exhaust, AC. They show "No Schedule". The mobile intervals are lost, so a mechanic should supply them.
- **The other intervals come from the web app.** They may differ from the lost mobile ones and should also be checked.
- **Driving habits do not shorten intervals.** The original adjustments are lost.
- **Some components are hidden** for electric, diesel and automatic vehicles. This is a new rule.
- **A verified towing number** is needed for the emergency guides.

## Not built

How inspection answers affect a component (lost with `VitalsScreen.tsx`), push notifications, the link from RevenueCat to `subscription_status`, the admin area, in-app account deletion, and live fuel prices.

## Tests

`npm test` in `backend/` runs the tests that need no database. To run all of them, set `GREG_TEST_DB` to an **empty scratch** Postgres 15+ database with superuser access, with `psql` installed. Never use a live database.
