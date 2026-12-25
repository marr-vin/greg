# GREG's live Supabase database

Exported read-only on 25 December 2026. This is the **original mobile backend**, created on 6 September 2026. Nothing in the live project was changed.

| File | Contents |
| --- | --- |
| `supabase/live/schema.sql` | Tables, constraints, functions, triggers, access policies and storage buckets. A record, not a migration |
| `backend/data/vehicle-catalogue.json` | 40 makes and 183 models with years, engines, fuel, transmission and Ghana market tier |
| `backend/data/mobile-emergency-guides.json` | 4 Ghana guides: hotlines, accident, in-car equipment, breakdown |

User records, the project address and all keys were left out on purpose. The live project holds one account, with one vehicle, 18 vitals and 4 tasks.

## Tables

| Table | Purpose |
| --- | --- |
| `profiles` | Name, email, plan (`free` or `premium`), notification choice, active vehicle |
| `vehicles` | Year, make, model, trim, engine, fuel, transmission, nickname, plate, odometer, image |
| `vehicle_vitals` | One row per vehicle and component: last check, plus inspection answers in `extra_data` |
| `maintenance_history` | Service log with cost, provider, notes, receipt and next service |
| `driving_habits` | Daily km (default 50), days per week (default 6), driving type, traffic, rough roads, heavy loads |
| `tasks` | Per-vehicle to-do list |
| `catalog_makes`, `catalog_models` | Shared vehicle catalogue |
| `emergency_guides` | Shared guides |

Storage buckets: `vehicle-images` (public) and `maintenance-receipts` (private). There are no edge functions and **no fuel table**.

## Original due calculation

From `calculate_vital_status`, checked by running it.

| Status | Distance remaining | Days remaining |
| --- | --- | --- |
| Overdue | below 0 km | below 0 |
| Due | 0 to 499 km | not used |
| Due Soon | 500 to 1,499 km | 0 to 6 |
| Good | 1,500 km or more | 7 or more |

Days are only considered when the distance result is Good. The app passed the intervals in, so **the mobile intervals are still missing**.

## Components and inspection answers

The app tracked 18 components: `ac_system`, `air_filter`, `alternator_starter`, `battery`, `brake_fluid`, `coolant`, `engine_oil`, `exhaust_emissions`, `fuel_system`, `lights_bulbs`, `safety_airbags`, `spark_plugs`, `steering_suspension`, `timing_system`, `tires`, `transmission_fluid`, `wheel_alignment`, `windshield_wipers`.

These field names survive in `extra_data`. The full option lists, and how answers changed the result, are lost.

| Component | Fields | Example values |
| --- | --- | --- |
| `engine_oil` | `engineOilColorIndex` | `2` (probably matches the numbered dipstick image) |
| `exhaust_emissions` | `exSmokeColor`, `exSymptoms`, `exVisualAnswer`, `exInspectionOption` | `none`, `[]`, `no`, `lt_1` |
| `safety_airbags` | `dbWarningSigns`, `dbVisualInspection`, `dbLastInspected` | `[]`, `good`, `lt_1y` |
| `steering_suspension` | `ssSymptoms`, `ssUsage`, `ssMonth`, `ssYear` | `[]`, `low`, month name, year as text |
| `tires` | `tiresTreadDepth`, `tiresMileage`, `tiresDrivingCondition`, `tiresLastPressureCheck`, `tiresLastRotatedMonth`, `tiresLastRotatedYear`, `tiresLastReplacedMonth`, `tiresLastReplacedYear` | `Excellent`, `Less than 10,000 km`, `Mixed Driving`, `This Month`, numbers |

The four starting tasks seen were: Check Tire Pressure, Top up Windshield Washer Fluid, Inspect Wiper Blades, Clean Battery Terminals.

## Problems to fix

The upgrade in `supabase/migrations/` addresses 1 (removes the number), 2, 3, 4 and 6 once it is applied.

1. **The towing number in the guides, `+233 50 123 4567`, looks like a placeholder.** Replace it with a verified number before anyone relies on it. Check the other safety and legal claims too.
2. `last_checked_date` is text in three formats: `99/99/9999`, `yyyy-mm-dd` and `Month yyyy`. The due calculation can fail on some of them.
3. A service that is overdue by date shows only "Due Soon" when its distance result is also "Due Soon".
4. "Citroën" is stored with broken characters. The export keeps it as found.
5. 15 makes have no models.
6. Access rules need tightening before launch.
