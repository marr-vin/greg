# Setting up the GREG backend

> **Do not run this migration on GREG's existing Supabase project.** That project was found after this was written and already has its own tables. This branch must be adapted to it first. See `docs/live-supabase.md`.

This backend is **new code**. It uses the recovered rules and schema, but it is not the lost original server. It has been tested on a plain Postgres 16 database, not yet on a live Supabase project.

## 1. Create the database

1. Create a new project at supabase.com. If you use the old GREG project, check first whether it already has tables: the script stops without changing anything if a name clashes.
2. Open **SQL Editor**, paste all of `supabase/migrations/20261225210000_greg_schema.sql`, and run it once.
3. In **Authentication**, turn on email sign-in.

## 2. Connect the mobile app

Copy the project URL and the public (anon or publishable) key into the app's `.env`. Never put the `service_role` or secret key in the app.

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

Adjust the import path to where the app lives. Expo may need its Metro `watchFolders` setting to import from outside the app folder; copying `supabase-service.js` and `greg-service.js` into the app also works.

## 3. Use it

Sign-up, login, email verification and password reset come from Supabase: `supabase.auth.signUp`, `signInWithPassword`, `verifyOtp`, `resetPasswordForEmail`. Pass the name as `options: { data: { display_name } }` at sign-up.

| Screen | Calls on `greg` |
| --- | --- |
| Garage | `getCars`, `createCar(details, history)`, `updateCar`, `deleteCar`, `decodeVin` |
| Vitals | `getCarVitals`, `saveCarVitals` |
| Fuel | `getFuelRecords`, `addFuelRecord`, `deleteFuelRecord`, `predictFuel` |
| Tasks | `getMaintenanceTasks(carId)`, `createMaintenanceTask`, `updateMaintenanceTask`, `deleteMaintenanceTask` |
| Mechanics | `getNearbyPlaces(lat, lng)` |
| Profile | `getProfileOverview`, `setDisplayName`, `getNotificationPreference`, `setNotificationPreference` |
| Emergency | No backend. Import `backend/data/greg-rules.json` |

Every method throws an `Error` whose message can be shown to the user, although a few database messages are technical.

## Rules that need a decision

| Rule | Current setting | Where to change it |
| --- | --- | --- |
| Overdue | Date or mileage limit reached, whichever comes first | `vehicle_vitals_status` view |
| Due soon | 30 days or 1,000 km before the limit. **Assumed. The original values have since been found** in `docs/live-supabase.md` and are not applied here yet | `due_soon_days`, `due_soon_km` in `maintenance_components` |
| Driving habits | Saved, but they do not shorten intervals. **The original adjustments are lost** | Not built |
| Hidden for electric cars | Engine oil, timing belt, air filter, fuel filter, spark plugs | `excluded_fuel_types` |
| Hidden for diesel cars | Spark plugs | `excluded_fuel_types` |
| Clutch fluid | Manual cars only | `required_transmission` |

A qualified mechanic should check the intervals before release.

## Changed from the web version

- Due dates, remaining distance and status are now calculated.
- Zero or negative fuel entries, future service dates and service mileage above the odometer are rejected.
- Tasks belong to one car. Deleting a car deletes its records.
- Recent activity shows the newest logs. Map results include counts and distances.
- A failed VIN or map lookup is reported as a failure.
- Km and litres only.

## Not built

Visual inspection logic (lost with `VitalsScreen.tsx`), push notifications, paid features and `isPro` checks, the admin area, in-app account deletion, and live fuel prices. `getFuelPrices` still returns the old fixed text.

## Tests

`npm test` in `backend/` runs the tests that need no database. To run them all, point `GREG_TEST_DB` at an **empty scratch** Postgres 15+ database that connects as a superuser, with `psql` installed. Never use a live database.
