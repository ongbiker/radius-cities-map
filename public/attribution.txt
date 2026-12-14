# Attribution and third-party licenses

| What | Used for | License / terms |
|---|---|---|
| GeoNames geographical database (geonames.org) | City names, coordinates, populations | Creative Commons Attribution 4.0 (CC BY 4.0): credit GeoNames, indicate changes (filtered to population >= 1,000, reformatted to JSON). |
| `all-the-cities` 3.1.0 (npm) | Packaged GeoNames extract used by `scripts/build-cities.mjs` | MIT (package code); data remains GeoNames CC BY 4.0. |
| OpenStreetMap data and tiles | Default map | ODbL data; the tile.openstreetmap.org service has a usage policy (see below). Credit: "© OpenStreetMap contributors". |
| OpenStreetMap Nominatim | Place-name search | Public instance usage policy (see below). |
| Esri World Imagery and Reference tiles | Satellite and labels layers | Esri terms of use apply; credit "Imagery © Esri" is shown in the map. |
| Leaflet 1.9.4 | Map library | BSD-2-Clause |
| Leaflet.draw 1.0.4 | Circle drawing tool | MIT |
| leaflet.locatecontrol 0.91.0 | "Show my location" button | MIT |
| Vite, TypeScript, Vitest, Playwright | Build and test tooling (not shipped) | MIT / Apache-2.0 |

In-app credit line (kept in `index.html`): Map data © OpenStreetMap contributors · Cities: GeoNames (CC BY 4.0) · Imagery © Esri.

## Usage-policy notes (verify the current terms before a public launch)
- **OSM tile server**: intended for light use; no heavy traffic, no bulk downloading, keep the attribution, and send a valid Referer. A public site with real traffic should use a commercial or self-hosted tile provider.
- **Nominatim public instance**: maximum 1 request per second, no search-as-you-type autocomplete, results cacheable, identify the app via Referer. This app queries only on submit and throttles to 1 request per 1.1 s. For more than light use, host your own or use a paid geocoder.
- **Esri tiles**: the free public tile endpoints are for light/non-commercial use; check Esri's terms or use a keyed provider for a public or commercial site.
