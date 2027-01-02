# The map

Everything happens inside GREG: finding a place, calling it, and being guided there.

## Where each part comes from

| Part | Source | If it fails |
| --- | --- | --- |
| Mechanics and fuel stations | Our own `places` table, all of Ghana, refreshed every Sunday from OpenStreetMap | Two public OpenStreetMap search servers, then the last list kept on the phone |
| Map picture | `tile.openstreetmap.org` | A note on the map. The list and directions still work |
| The route | `routing.openstreetmap.de`, then `router.project-osrm.org` | "We couldn't work out the way", with Try again |

The phone asks our database through `places_near(lat, lng, km)`. The weekly refresh is in `greg_private.ask_for_places()` and `greg_private.save_places()`. A bad or short answer is refused, so the old list stays.

## Adding or hiding a place

- To hide a wrong one: set `hidden = true` in `places`. The refresh keeps it hidden.
- To add one: insert a row with an `id` starting `greg/`. The refresh never touches those.

OpenStreetMap lists only about 280 garages and tyre shops in Ghana, and fewer than half have a name. Fuel stations are well covered, with about 3,100.

## Location

The first time the map opens, GREG explains why it needs location, then the phone asks for permission. Refused, blocked in the settings, switched off, no signal yet and approximate only (not enough for directions) each have their own message and next step. Anyone can choose a town instead. Location is only used while the app is open.

For the privacy policy: our database gets the position rounded to about 100 m and doesn't store it. The route server gets the exact start and end, because it can't work out a route without them. The map picture server can tell which area is being looked at.

## Before launch

The map picture and route servers are free, run by volunteers, and promise nothing. They allow light use only. Before a public launch, move to a paid or self-hosted service. Only these settings change: `EXPO_PUBLIC_TILE_URL` and `EXPO_PUBLIC_ROUTE_URL`.

Travel times don't include traffic. Directions stop when GREG is closed or in the background.
