# GREG technical specification

Dec 23, 2026

## Summary

**The rebuild target is the mobile app, `greg-native`, and its source code is missing.** The folder holds settings, images, logs and dependencies, but no `src` folder. A second check on 23 December 2026 gave the same result.

The web app’s source and server are missing too. Its behaviour is still recoverable, because a compiled build survives with all its frontend logic. That build is the best available reference for the mobile app’s rules, but the two apps were not identical.

Five findings matter most for the rebuild:

1. **The largest mobile file is lost.** `VitalsScreen.tsx` was 191 KB in July 2026, about half of the mobile source. It probably held the inspection guidance, and nothing else found replaces it.
2. **The old files may still be on this computer.** They were in `C:\Users\Marvin\greg-native`. That account is gone, but a `C:\Windows.old` folder exists, which is where Windows keeps a previous installation. It has not been searched, because access could not be granted remotely.
3. **GREG exists in three generations**: a July 2026 web app with a server and accounts, an October 2026 web build with neither, and the mobile app using Supabase and RevenueCat.
4. **Maintenance predictions do not work in the web build.** The 17 service intervals exist, but no code compares them with dates or mileage. Whether the mobile app calculated them is unknown.
5. **There is no diagnostic engine in the web build.** It has searchable static emergency guides only.

### How far each part can be trusted

| Part | Evidence | Confidence |
| --- | --- | --- |
| Web frontend, October 2026 | Compiled build, read in full; data functions also executed | High for behaviour; original file and component names are lost |
| Database, July 2026 | SQLite backup with its write-ahead log, integrity check passed | High for the schema on that date |
| Web server | Package scripts, example settings, database, admin calls in the build | Low: no server code survives |
| Mobile app | File names, route list, development log fragments, images | Low: structure known, logic mostly unknown |

### How sources are cited

- **\[Build\]** is `greg/dist/assets/index-Dyv1n2MC.js`. Names in brackets such as `[xP]` are its compressed component names. Method names such as `createCar` are original.
- **\[DB\]** is `greg-db-backup/greg.db` with its `-wal` file.
- **\[Log\]** is `greg-native/.expo/dev/logs/start.log`.
- **\[Lint\]** is `greg-native/.expo/cache/eslint/.cache_orfsiv`, which lists the mobile source files.
- **\[Routes\]** is `greg-native/.expo/types/router.d.ts`.

## Project locations

Three folders under `C:\Users\hp\Documents` hold everything found.

| Folder | Contains | Missing |
| --- | --- | --- |
| `greg` | Web app configuration, `.env.example`, compiled `dist` build | `src/` (referenced by `index.html`), `server/index.js` (referenced by `package.json`), `public/`; the inner `greg/greg` folder is empty |
| `greg-native` | Mobile configuration, images, development log, lint cache, Git history | The current `src/`; also `scripts/` |
| `greg-db-backup` | `greg.db`, `greg.db-wal`, `greg.db-shm` | Nothing apparent; all three files are needed together |

- The mobile Git history has one commit, dated 14 July 2026. It is the unmodified Expo starter template and contains no GREG code.
- The web folder has no Git history.
- Both `.env` files were left unopened because they hold live settings.
- `node_modules` was not read, apart from a filename check.

## Architecture and technology

### Generation 1: web app with a server (July 2026)

Express server, SQLite database, email accounts, a subscription and an admin area.

- React 18 and Vite 6 frontend on port 5173, passing `/api` calls to port 3001 (`vite.config.js`).
- Express 4 server at `server/index.js`, using `better-sqlite3`, `cors`, `dotenv` and `uuid` (`package.json`).
- Paystack-style payments: the `payments` table has a `paystack_data` column \[DB\].
- The product was also called **LuxAuto**. That name survives in page copy, the admin area and the example settings.

### Generation 2: local-only web app (late October 2026)

The current build. It has no login and no server dependency except the admin area.

- React 18, React Router 7, Framer Motion, Lucide icons, Leaflet maps and Tailwind.
- All user data sits in browser `localStorage`, managed by one data service \[Build, `Xe`\].
- It calls NHTSA, Overpass and OpenStreetMap directly from the browser.
- `@supabase/supabase-js` is installed, but the build contains no Supabase code.

### Generation 3: mobile app (July to November 2026)

- Expo SDK 58, React Native 0.88 and Expo Router (`package.json`).
- Supabase for accounts, with sessions kept in secure storage or AsyncStorage at different times \[Log\].
- RevenueCat for a paywall and customer centre. The log shows only a test-store key and preview mode in use.

### Settings by name

| App | Variables |
| --- | --- |
| Web (`.env.example`) | `MONTHLY_PRICE_USD`, `MONTHLY_PRICE_GHS`, `APP_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `PORT`, optional `GOOGLE_MAPS_API_KEY` |
| Mobile \[Log\] | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` |

## Features

### Web app, from the build

The dashboard `[xP]` has eight tabs and opens on Fuel Predictor.

| Feature | How it works | Source | State |
| --- | --- | --- | --- |
| Device identity | Creates a random ID on first visit and asks for a display name of 2 to 40 characters, or “Skip” for “Driver” | `I_`, `mP` | Works |
| Overview | Active vehicle, odometer, average consumption, due count, points | `xP` | Due count always 0 |
| Garage | Lists vehicles, switches the active one, adds from 13 presets or a VIN | `xP`, `createCar` | Works; no edit or delete control |
| VIN lookup | Returns make, model, year, engine, fuel and body class | `decodeVin` | Works, weak validation |
| Vehicle setup | Three steps: specifications, driving habits, service history | `xP` | Saves everything; habits are never used |
| Fuel log | Records distance, fuel used and notes; entries can be deleted | `addFuelRecord`, `deleteFuelRecord` | Works |
| Odometer update | Must exceed the current reading | `xP`, `updateCar` | Works |
| Trip fuel prediction | Estimates fuel from the vehicle’s average | `predictFuel` | Works from 2 logs |
| Maintenance tracker | 17 components with interval, last service, remaining distance and due date | `ul`, `getCarVitals`, `saveCarVitals` | Stores history; predictions missing |
| Custom tasks | Title and optional due date, toggled done | `createMaintenanceTask` | Works; no delete, and shows tasks for all vehicles |
| Due notifications | Browser notification per due item, once a day | `xP` | Never fires, as nothing becomes due |
| Fuel prices | Three fixed Ghana prices | `getFuelPrices` | Hard-coded |
| Emergency guide | 19 guides, hotlines, accident checklist, essentials list, search | `hP` | Works |
| Nearby places | Mechanics and fuel stations within 10 km on a map | `cP`, `getNearbyPlaces` | Partly works |
| Achievements | Points, four fixed badges, streak, CO₂ figure | `xP` | Badges and streak are placeholders |
| Profile | Device ID with copy, rename, statistics, activity, full reset | `xP` | Works |
| Admin | Separate login; overview, users and payments | `_P`, `wP` | Needs the missing server |

### Figures shown to users

| Figure | Formula |
| --- | --- |
| Achievement points | fuel logs × 10 + completed tasks × 15 |
| Estimated savings | completed tasks × $12 |
| CO₂ saved | fuel logs × 0.3 kg |
| “Calculations” | number of fuel logs, not predictions |
| Day streak | always 0 |

### Public pages

Home, About, Features, Smart Garage and Emergencies. The Smart Garage page shows fixed demonstration values, such as a 94% health score and 32.4 MPG. Home page figures such as “98% user satisfaction” are also fixed.

The Features page advertises expense tracking, repair records, insurance expiry and engine monitoring. The build implements none of these.

### Mobile app, reconstructed from traces

The app had six tabs in September 2026: garage, vitals, fuel, emergency, mechanics and profile. It opened on Garage by default (`src/app/index.tsx`) \[Log\].

File sizes below are from 18 July 2026 \[Lint\]. Later changes are known only from the log. Purposes marked “likely” are inferred from names.

| File in `src/` | Size | Purpose |
| --- | --- | --- |
| `screens/VitalsScreen.tsx` | 191.3 KB | Likely component tracking and visual inspection guidance |
| `screens/GarageScreen.tsx` | 51.7 KB | Vehicles, plus a searchable preset catalogue |
| `screens/FuelScreen.tsx` | 14.1 KB | Likely fuel logging and prediction |
| `context/VehicleContext.tsx` | 10.0 KB | Shared vehicle data (`useVehicles`) |
| `screens/EmergencyScreen.tsx` | 9.2 KB | Likely emergency guides |
| `screens/TasksScreen.tsx` | 8.1 KB | Likely maintenance tasks; not among the September tabs |
| `screens/ProfileScreen.tsx` | 7.5 KB | Profile and settings rows |
| `context/AuthContext.tsx` | 6.7 KB | Account state, using Supabase by September |
| `screens/SignupScreen.tsx`, `LoginScreen.tsx`, `VerifyScreen.tsx`, `WelcomeScreen.tsx`, `ForgotPasswordScreen.tsx` | 3.3 to 6.4 KB each | Account entry and verification |
| `constants/constants.ts` | 5.0 KB | Likely service intervals and other fixed data |
| `api/nhtsa.ts` | 3.5 KB | NHTSA lookup, with a local list of popular makes as fallback |
| `models/types.ts` | 2.0 KB | Data types |
| `utils/storage.ts` | 1.4 KB | Device storage |
| `screens/MechanicScreen.tsx`, `lib/supabase.ts` | Unknown | Added after July; nearby mechanics (likely) and the Supabase connection |

#### Behaviour confirmed by the log

- **Routes** \[Routes\]: home, explore, login, signup, verify, forgot-password, paywall. `explore` was the unmodified Expo starter page in July.
- **App structure** (`src/app/_layout.tsx`): `RevenueCatProvider` wraps `AuthProvider`, which wraps `VehicleProvider`. A code comment says this lets every screen check `isPro`.
- **Paid tier**: `isPro` shows that some features were meant for subscribers. Which ones, and at what price, is unknown.
- **Customer centre and paywall**: both were opened through RevenueCat’s own screens in October. Neither worked in Expo Go.
- **Catalogue search** (`GarageScreen.tsx`): matches make and model, ignoring case and surrounding spaces. An empty search shows everything.
- **Supabase**: saved sessions refresh automatically. The storage method changed from secure storage to AsyncStorage on 6 September.
- **Known failures**: a missing Supabase address stopped the app at launch, and the server could not be reached on 23 September. NHTSA failures fell back to the local list.

#### Visual condition checks

These images survive in `assets/images`. The text and logic around them do not.

| Image | Shows |
| --- | --- |
| `dipstick.jpg` | Engine oil in three numbered states, light to black; no labels |
| `transmission_dipstick.png` | Bright pinkish-red (healthy), light brown (aging), dark brown or black (dirty) |
| `timing_belt_reference.png` | Healthy, worn or cracked, severely damaged |
| `corrosion.jpg` | Heavy corrosion on a battery terminal |

## Data models

### Current web app: browser storage

Keys follow the pattern `greg_<deviceId>_<name>` \[Build, `It` and `Ci`\].

| Key | Contents |
| --- | --- |
| `greg_device_id`, `greg_display_name` | Identity, stored without the device prefix |
| `cars` | `id`, `make`, `model`, `year`, `nickname`, `odometer`, `fuel_type`, `engine_type`, `transmission_type`, `distance_unit`, `fuel_unit`, `avg_daily_distance`, `avg_daily_distance_actual`, `drive_environment`, `days_driven_per_week`, `heavy_traffic`, `heavy_loads`, `rough_dusty_roads`, `created_at` |
| `vitals` | By car, then component: `lastCheckedDate`, `lastOdometerKm`, `status`, `nextDueDate`, `remaining_km`, `days_remaining` |
| `tasks` | `id`, `title`, `due_date`, `car_id`, `completed`, `created_at` |
| `fuel_logs` | `id`, `car_id`, `distance`, `fuel_used`, `notes`, `created_at` |
| `notif_opt_in` | True or false |
| `due_notify_<car>_<component>_<day>` | Daily notification marker, no device prefix |
| `luxauto_admin_token` | Admin session token |

A car links to vitals, tasks and fuel logs by `id`. Nothing enforces those links.

**Vehicle defaults** (`createCar`): year 2020, odometer 0, petrol, automatic, km, litres, mixed driving, 7 days a week, all severe-use flags off.

### July 2026 server database

| Table | Key fields | Relationship |
| --- | --- | --- |
| `users` | name, unique email, `password_hash`, subscription status, payment method, price (default $3.33), billing dates, notification opt-in | Parent of all user data |
| `sessions` | token | User; cascade delete |
| `password_reset_tokens` | token, `expires_at` | User; cascade delete |
| `cars` | make, model, year, nickname, plate, units | User; cascade delete |
| `fuel_records` | distance and `fuel_used`, both required to exceed 0 | Car; cascade delete |
| `maintenance_tasks` | title, `due_date`, completed | User; car link cleared if the car is deleted |
| `vehicle_vitals` | `vital_key`, last checked date and odometer, next due date and odometer, status, notes | User and car; one row per car and component |
| `prediction_logs` | trip distance, predicted fuel | User and car |
| `activity_logs` | message | User |
| `payments` | unique reference, `amount_minor`, currency (default GHS), channel, status, `paystack_data`, `paid_at` | User; cascade delete |
| `admin_users`, `admin_sessions` | admin email, `password_hash`, name; token | Separate from users |

- The backup holds 4 users, 2 cars, 3 pending payments and 12 activity entries. Fuel, vitals, task and prediction tables are empty.
- `cars` has no odometer, transmission or driving-habit columns, so this schema predates the current web app.
- `vehicle_vitals` includes `next_due_date` and `next_due_odometer_km`. The server was therefore designed to store calculated due points.

### Live Supabase database (mobile app)

The mobile app’s database was found on 25 December 2026 and exported read-only. It has 9 tables: `profiles`, `vehicles`, `vehicle_vitals`, `maintenance_history`, `driving_habits`, `tasks`, `catalog_makes`, `catalog_models` and `emergency_guides`. There is no fuel table, so mobile fuel logs were stored elsewhere or never saved.

**Tracked components (18):** `ac_system`, `air_filter`, `alternator_starter`, `battery`, `brake_fluid`, `coolant`, `engine_oil`, `exhaust_emissions`, `fuel_system`, `lights_bulbs`, `safety_airbags`, `spark_plugs`, `steering_suspension`, `timing_system`, `tires`, `transmission_fluid`, `wheel_alignment`, `windshield_wipers`. This list differs from the web app’s 17.

**Original due calculation** (`calculate_vital_status`):

| Status | Distance remaining | Days remaining, if distance is Good |
| --- | --- | --- |
| Overdue | Below 0 km | Below 0 |
| Due | 0 to 499 km | Not used |
| Due Soon | 500 to 1,499 km | 0 to 6 |
| Good | 1,500 km or more | 7 or more |

The intervals themselves were passed in by the lost app code, so the mobile intervals are still unknown.

**Inspection answers** are stored in `vehicle_vitals.extra_data`. Saved answers survive for engine oil colour, exhaust, airbags, steering and suspension, and tires. They show the questions asked, but not how answers affected the result.

## APIs and integrations

### External services in use

| Service | Purpose | Behaviour | Source |
| --- | --- | --- | --- |
| NHTSA vPIC | VIN decoding | `decodevinvalues/<VIN>`; missing year becomes 2020, missing fuel becomes Petrol | `decodeVin` |
| Overpass | Nearby fuel stations and repair shops | 10 km radius, 15-second query limit; errors return an empty list | `getNearbyPlaces` |
| OpenStreetMap | Map tiles | Used through Leaflet | `cP` |
| Google Maps | Directions link only | Opens the destination by coordinates | `$g` |
| Browser location | Centres the map | 12-second timeout; falls back to Accra (5.6037, -0.187) | `cP` |
| Browser notifications | Due reminders | Asks permission after saving service history | `xP` |

Paystack is removed from the web build: `initializePayment` always returns “Payments have been removed.” Old payment pages redirect to the dashboard.

### Server endpoints still called by the web app

Only admin endpoints remain \[Build, `rr`\]. Requests carry the admin token as a Bearer header.

| Endpoint | Returns, as the interface uses it |
| --- | --- |
| `POST /api/admin/login` | `token`, `admin` |
| `GET /api/admin/me` | `admin` |
| `GET /api/admin/stats` | `totalUsers`, `premiumUsers`, `totalPayments`, `mobileMoneyPayments`, `revenueGhs` |
| `GET /api/admin/users` | `users` with name, email, plan, car and payment counts, join date |
| `GET /api/admin/payments` | `payments` with user, `amount_minor`, channel, status, dates |

The database implies other endpoints for sign-up, login, password reset, cars, fuel, tasks, vitals and payments. Their paths and rules cannot be recovered from these files.

## Maintenance rules

### Service intervals

These 17 rules are the complete interval catalogue \[Build, `ul`\]. Priority 1 is most urgent. A component is presumably due at whichever limit comes first, but no surviving code states this.

| Priority | Component | Key | Months | Kilometres | Tier |
| --- | --- | --- | --- | --- | --- |
| 1 | Engine oil | `engine_oil` | 6 | 10,000 | Critical |
| 2 | Brake fluid | `brake_fluid` | 24 | 40,000 | Critical |
| 3 | Brake pads | `brake_pads` | 12 | 20,000 | Critical |
| 4 | Brake rotors | `brake_rotors` | 24 | 50,000 | Critical |
| 5 | Coolant / radiator fluid | `coolant` | 24 | 50,000 | Critical |
| 6 | Battery | `battery` | 36 | 60,000 | Critical |
| 7 | Timing belt | `timing_belt` | 60 | 100,000 | High |
| 8 | Transmission fluid | `transmission_fluid` | 36 | 60,000 | High |
| 9 | Air filter | `air_filter` | 12 | 20,000 | High |
| 10 | Cabin air filter | `cabin_air_filter` | 12 | 15,000 | Routine |
| 11 | Tires (tread and rotation) | `tires` | 24 | 20,000 | High |
| 12 | Fuel filter | `fuel_filter` | 18 | 30,000 | High |
| 13 | Spark plugs | `spark_plugs` | 36 | 60,000 | High |
| 14 | Power steering fluid | `power_steering_fluid` | 24 | 50,000 | Routine |
| 15 | Clutch fluid | `clutch_fluid` | 24 | 50,000 | Routine |
| 16 | Windshield washer fluid | `windshield_washer_fluid` | 3 | 5,000 | Routine |
| 17 | Wiper blades | `wiper_blades` | 12 | 15,000 | Routine |

- **Tier labels**: “Critical — safety & engine”, “High — major components”, “Routine — comfort & visibility”.
- **Status labels**: `ok` is “Good”, `due_soon` is “Inspect Soon”, `overdue` is “Overdue”.
- **Due list order**: overdue first, then due soon, then by priority (`vP`).
- Each component also has a one-line reason shown to the user, stored in the `why` field of `ul`.

### Starting values for a new vehicle

- If the owner enters history, each dated component uses that date and odometer.
- Components without a date use today and the current odometer.
- If the owner chooses “No, start from today”, all 17 use today and the current odometer.

### What is not calculated

The build has no formula for next due date, next due mileage, days remaining or status. `saveCarVitals` always writes `status: "ok"` and leaves the other values empty.

This was confirmed by running the extracted code. Engine oil last changed in 2015, at 1,000 km on a car now at 200,000 km, returned status `ok` and an empty due list. The maintenance card for it reads “0 km overdue” beside a “Good” badge.

Driving environment, days per week, heavy traffic, heavy loads and dusty roads are saved and displayed. The interface says they “customize wear calculations dynamically”, but no calculation uses them. The severity adjustments GREG intended are therefore unknown.

## Prediction and diagnostic logic

### Fuel prediction

`predictFuel` is the only working prediction.

- Rate = total fuel ÷ total distance, across all logs for the vehicle.
- Predicted fuel = trip distance × rate, to two decimals.
- Average consumption shown = rate × 100, as litres per 100 km.
- A missing or zero trip distance becomes 50.

| Logs | Result |
| --- | --- |
| 0 to 1 | No prediction; asks for at least 2 entries |
| 2 to 4 | Prediction, medium confidence |
| 5 or more | Prediction, high confidence |

Confidence depends only on the number of logs, not on how consistent they are.

### Average distance

`addFuelRecord` sets `avg_daily_distance_actual` to total distance ÷ number of logs. The interface labels it “km/day”, but it is distance per log.

### Diagnostics

The web build matches typed words against guide text; it does not infer a cause. The closest thing to decision logic is this fixed symptom mapping \[Build, `Vg`\]:

| Symptom | Stated meaning or action |
| --- | --- |
| White smoke | May indicate a coolant issue |
| Black smoke | Possible fuel issue |
| Blue smoke | Oil burning problem |
| Grinding noise | Possible brake issue |
| Knocking noise | Possible engine problem |
| Squealing noise | Belt or brake problem |
| Engine light | Check engine soon |
| Oil light | Stop vehicle immediately |
| Battery light | Charging issue |
| Brake warning | Brake system problem |
| Temperature warning | Overheating |

The mobile images add three visual scales: transmission fluid (healthy, aging, dirty), timing belt (healthy, worn or cracked, severely damaged), and engine oil numbered 1 to 3. The code that used them is missing.

## User workflows and states

### Entry

1. A device ID is created on first visit (`I_`).
2. Without a display name, the dashboard redirects to `/signup`.
3. Entering a name or choosing “Skip for now” opens the dashboard.
4. “Log out” clears the name only; vehicle data stays on the device.
5. “Reset Identity” asks for confirmation, clears all browser storage for the site and returns to `/signup`.

`/login` and `/reset-password` redirect to `/signup`. `/garage`, `/vehicles`, `/maintenance`, `/profile`, `/pricing`, `/paywall` and `/payment/callback` redirect to `/dashboard`.

### Add a vehicle

1. Choose a preset, or decode a VIN and select “Use This Vehicle”.
2. Specifications: odometer (required, 0 or more), fuel type, optional engine, transmission.
3. Driving habits: daily distance (required, 0 or more), environment, days per week, three severe-use flags.
4. Service history: enter dates and mileage, or start from today.
5. The vehicle becomes active and the Maintenance tab opens.

Presets: Toyota Corolla 2020, Honda Civic 2019, Nissan Altima 2021, Ford Focus 2018, Hyundai Elantra 2022, Kia Sportage 2021, Mazda CX-5 2020, Range Rover Sport 2022, Evoque 2021 and Velar 2020, Suzuki Swift 2021, Vitara 2020 and Jimny 2022.

### Record a service

1. Edit the date and odometer for any component in “Update Service History”.
2. Save; at least one date is required across the form.
3. If notifications are off, GREG asks to enable them.

### States the new interface must cover

| Area | States |
| --- | --- |
| Dashboard | Loading, no vehicle, vehicle active, error banner |
| Fuel | No logs, 1 log, enough logs, predicting, result |
| VIN | Idle, decoding, decoded, failed |
| Component | Good, inspect soon, overdue, no record |
| Notifications | Off, enabled, unsupported, refused |
| Map | Loading, located, location refused, no results |
| Task | Open, done |
| Admin | Checking session, signed out, signed in, failed login |

## Emergency content

The 19 guides are fixed content and should be carried over word for word from \[Build, `Vg`\].

- **Critical filter**: flat tire, overheating, dead battery, brake failure, blowout, fire.
- **Other guides**: accident, engine stops while driving, low fuel, locked keys, headlight failure, visibility, skidding, stuck in mud or sand, smoke, flooded roads, strange noises, dashboard lights, weather.
- **Guide fields**: signs, steps, spare-tire steps, jump-start steps, prevention, checks, important, after crossing, do-nots, and titled subsections.
- **Hotlines**: Police 191, Fire Service 192, Ambulance 193. These are Ghana numbers, shown to every user.
- **Essentials checklist**: 13 items, from spare tire to power bank.
- **Flat tire extras**: a six-item kit, and the warning “Never change a tire near fast-moving traffic.”

The accident checklist has nine steps: calm, hazards, safe place, call, photos, exchange details, witness, do not admit fault, report to insurer. Progress is counted but lost on reload.

### Search behaviour

- Search covers the title and every text field of each guide.
- It also offers a hotline when the words match, for example “robbery” for Police or “injury” for Ambulance (`IS`).
- Fuel words switch the map to stations. Repair or tyre words switch it to mechanics.

## Frontend logic to carry over

Because the current app has no server for user data, all of this logic exists only in the frontend build.

| Logic | Source |
| --- | --- |
| Device identity, naming, log out versus reset | `I_`, `Od` |
| All storage reads and writes, and vehicle defaults | `Xe`, `It`, `Ci` |
| Interval catalogue, tiers, priorities, reasons | `ul`, `pP` |
| Due-list ordering | `vP`, `gP` |
| Fuel statistics, prediction and confidence levels | `getFuelRecords`, `predictFuel` |
| Setup steps, validation and starting service values | `xP` |
| Odometer must increase | `xP` |
| Once-a-day notification rule | `xP` |
| VIN field mapping | `decodeVin` |
| Map query, filters, fallback location, directions links | `cP`, `getNearbyPlaces` |
| Emergency guides, hotline keywords, checklists | `Vg`, `DS`, `Qd`, `zS`, `Ug` |
| Points, savings and CO₂ formulas | `xP`, `getProfileOverview` |
| Admin session and API calls | `rr`, `O_` |

### Validation and messages

| Rule | Behaviour |
| --- | --- |
| Display name at sign-up | At least 2 characters, at most 40 |
| New odometer | Must exceed the current value |
| Fuel distance and amount | Required numbers, but zero and negatives are accepted |
| VIN | Hint says 11 to 17 characters; not enforced |
| Task title | Required |
| Corrupt stored data | Falls back to an empty list or default |

## Missing files

| Missing | Why it matters | Where to look |
| --- | --- | --- |
| Mobile `src/`, above all `VitalsScreen.tsx` | The rebuild target; holds most of the app’s own logic | `C:\Windows.old\Users\Marvin\greg-native`, then backups, GitHub or another computer |
| Supabase project schema | Recovered on 25 December 2026; see Live Supabase database | Supabase dashboard |
| RevenueCat set-up | Products, prices and what `isPro` unlocks | RevenueCat dashboard |
| Web `server/` | May contain the original due-date and severity calculations | `C:\Windows.old`, same places |
| Web `src/` | Original names and comments; behaviour is already recovered | Same places |

Windows normally deletes `Windows.old` automatically some days after an upgrade, so copy anything needed from it promptly.

## Defects in the web build

### High impact

1. **Maintenance status is never calculated.** Overdue components show as “Good” (`saveCarVitals`, `getCarVitals`).
2. **Every serviced component reads “0 km overdue”.** The card treats an empty value as zero (`xP`).
3. **Reminders never fire**, because the due list is always empty (`xP`).
4. **Driving habits have no effect**, although the interface says they do (`xP`).
5. **The admin area cannot work from these files**, because its server is missing (`rr`).

### Medium impact

6. Zero or negative fuel entries are accepted and distort predictions (`addFuelRecord`). The July database rejected them.
7. The “km/day” figure is really distance per log (`addFuelRecord`). Deleting a log does not update it.
8. Map filter counts always show 0, and distances appear blank. `getNearbyPlaces` does not return the `counts` and `distanceKm` values the map expects.
9. A map service failure looks the same as “no places found” (`getNearbyPlaces`).
10. A failed VIN lookup can return blank make and model and still offer “Use This Vehicle” (`decodeVin`).
11. VIN engine and fuel data are dropped when setup begins (`Hs`).
12. Tasks from every vehicle appear under whichever vehicle is active (`getMaintenanceTasks`).
13. All 17 components apply to every vehicle, including engine oil on electric cars and clutch fluid on automatics (`ul`).
14. `deleteCar` leaves the vehicle’s logs, tasks and service history behind. No screen currently calls it.

### Low impact

15. Fuel prices are fixed text presented without a date (`getFuelPrices`).
16. Badges, day streak, savings and CO₂ are placeholders or arbitrary multipliers.
17. The brand switches between Greg and LuxAuto.
18. Clearing browser data erases everything; there is no export or backup. Separately, “Recent Activity” shows the five oldest fuel logs, not the newest (getProfileOverview).

## Unresolved questions

1. Is the mobile source in `C:\Windows.old\Users\Marvin\greg-native`? This changes the plan more than any other answer.
2. If it cannot be recovered, may the web build’s rules be used for the mobile app?
3. Which features should `isPro` unlock, and at what price?
4. Are the Supabase and RevenueCat projects still active and accessible?
5. What service intervals did the mobile app use for its 18 components? The due thresholds are recovered, but the intervals are not.
6. How should city driving, heavy loads and dusty roads shorten intervals? No file found states this.
7. Should maintenance tasks return as a tab? The screen existed in July but was not among the September tabs.
8. Is Ghana the only market? This affects hotlines, currency and fuel prices.
9. Is the final brand GREG or LuxAuto?

## Proposed improvements

Nothing in this section exists in GREG today. Each item needs approval before it is built.

- Calculate due dates and mileage from the 17 existing intervals, using whichever limit comes first.
- Agree severity adjustments and “due soon” thresholds, then test them against sample vehicles.
- Show only the components relevant to each fuel and transmission type.
- Validate fuel entries and VINs, and separate “service unavailable” from “nothing found”.
- Add vehicle editing and deletion, data export and backup.
- Have a qualified mechanic review the service intervals and emergency guidance.
- Put the recovered source under version control with a remote copy.

## Next step

Search `C:\Windows.old` for the mobile source before any rebuilding starts. If it is found, the mobile sections of this specification need a full revision from the real code.

No interface work has started, and none will start until design references and approval arrive.
