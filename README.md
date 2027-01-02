# GREG

Car maintenance and diagnostics app. The target is the **mobile app** (Expo / React Native). This repository holds the backend material recovered from the existing project files.

## Read this first

- **The original server code is lost.** There is no `server/index.js` here. The backend is now GREG's Supabase project: see `docs/backend-setup.md`.
- **The original mobile source is lost too**, including `VitalsScreen.tsx`, which probably held the inspection guidance.
- `greg-service.js` and `catalogue.js` in `backend/src` were recovered from the compiled web build. They behave identically, including known defects, which are marked `DEFECT` in the code. The new backend fixes those defects.

## Layout

| Path | Contents |
| --- | --- |
| `supabase/migrations/` | **New.** Upgrade script for the existing Supabase database |
| `backend/src/supabase-service.js` | **New.** The service the mobile app should use |
| `docs/backend-setup.md` | **New.** How to set up and use the backend |
| `backend/src/greg-service.js` | Original web logic: vehicles, service history, tasks, fuel logs, fuel prediction, VIN lookup, nearby places |
| `backend/src/catalogue.js` | Due-item ordering, guide and hotline search, new-vehicle set-up, points |
| `supabase/live/schema.sql` | The existing Supabase structure, as exported |
| `backend/data/vehicle-catalogue.json` | The original 40 makes and 183 models. The full list is described in `docs/car-list.md` |
| `backend/data/greg-rules.json` | 17 service intervals, 19 emergency guides, hotlines, checklists, vehicle presets |
| `backend/db/schema.sql` | July 2026 server database: 12 tables, structure only |
| `docs/technical-specification.md` | Full specification, defects and open questions |
| `docs/mobile-source-fragments.md` | Surviving lines of the mobile code |
| `reference/` | Original configuration, images and the compiled web build. Reference only |

## Original Supabase backend

The mobile app's own database still exists. Its structure, vehicle catalogue, Ghana emergency guides and original due calculation are recorded in `docs/live-supabase.md`.

## Run the tests

Needs Node 20 or later. There is nothing to install.

```
cd backend
npm test
```

## For the frontend developer

- Put the new app in a `frontend/` folder.
- Work on a branch and open a pull request into `main`.
- Do not reuse the old web design in `reference/web-app`. New design references are coming.
- Use `supabase-service.js` for data. `greg-service.js` is the old web logic, kept for reference and shared lookups.
- `catalogue.js` reads its data with Node's file system. In React Native, import `backend/data/greg-rules.json` directly instead.

## Not included, on purpose

- Both `.env` files, because they hold live settings. `backend/.env.example` lists the web server's variable names. The mobile app also needs `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- The database backup, because it holds real users' emails and password hashes.
- The development log, `node_modules`, Expo starter images and the old `.agents` instructions.

## Credits

Vehicle data by [VehiclesDB](https://vehiclesdb.com) (CC BY 4.0), with data from NHTSA. See `docs/car-list.md`.
