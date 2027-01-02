# GREG's car list

Added on 2 January 2027: 2,637 models from 134 makes. The first 183 models were kept exactly as they were.

| Source | Used for |
| --- | --- |
| [VehiclesDB](https://vehiclesdb.com) 2026.12.2, CC BY 4.0 | Models found in the official vehicle registers of 18 countries |
| [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/), through [open-vehicle-db](https://github.com/plowman/open-vehicle-db) | Models sold in the US |
| A list written for GREG | Cars common in Ghana, African and Chinese makes, and badge names such as C300 and RX 350 |

- **Credit is required** by the licence. It is not shown in the app, by the owners' choice, so put "Vehicle data by VehiclesDB (vehiclesdb.com)" in the App Store and Google Play descriptions. The registers' own notices are in `car-list-credits.md`.
- **Tiers** decide the order in search: 1 is very common in Ghana, 2 is seen or likely there, 3 is everything else. The new tiers 1 and 2 are a judgement, not statistics. Change `ghana_tier` in `catalog_models` to correct one.
- **Fuel, gearbox and engine** are empty for the new models because they differ by version. The owner picks them.
- **Left out:** motorcycles, trailers, campers, heavy US lorries and trim levels.
- **To add a car:** add a row to `catalog_models` in Supabase. Phones pick it up within a day. `greg-mobile-frontend/src/data/catalogue.json` is the copy used offline.
