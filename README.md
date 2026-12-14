# Radius Cities Map

Draw a circle on a map and see which cities and towns are inside it. Runs entirely in the browser: no backend, no accounts, no tracking.

An independent project. It is not affiliated with or endorsed by any other map-tools website.

## Features
- Set the center by clicking the map, using the circle tool, your current location, a place name, or lat/lng.
- Radius in km, miles, metres or feet. Several circles at once; drag handles to move or resize the selected one.
- List of cities in range: nearest first, with country, distance and population. Sort, filter by name, minimum population (default 15,000+), export CSV, click a row to fly to the city. Shows the nearest 500 when more match.
- Circle details: center, circumference, area (km², mi², acres).
- Street, satellite and labels layers, fullscreen, scale bar.
- Shareable link: circles, unit and minimum population are kept in the URL.

## Run it
```bash
npm install
npm run build:data   # regenerates public/data/cities.json from the all-the-cities package
npm run dev          # http://localhost:5173
npm test             # unit tests (Vitest)
npm run test:e2e     # browser tests (Playwright, uses installed Microsoft Edge)
npm run build        # type check + static build into dist/
```
The `dist/` folder is plain static files; any static host works. `cities.json` is about 5 MB (about 2.2 MB gzipped), so serve it with compression.

## Install as an app
Open the site in Edge or Chrome and choose **Install this site as an app** (Edge: menu > Apps; Chrome: install icon in the address bar). After the first visit the app and the cities data are cached, so it opens offline; map tiles and place search still need internet. `npm run test:pwa` checks the manifest, offline use and installability against a production build.

## How it works
- Distances use the Haversine formula on a spherical Earth (radius 6,371,008.8 m). Circles are drawn as geodesic polygons from the same model, so what you see matches what is counted. Accuracy is within a fraction of a percent of true ellipsoidal distance, fine for this use, not for surveying.
- Cities come from GeoNames places with population of at least 1,000, via the `all-the-cities` package. Populations are approximate and some places are missing or duplicated; regions are not shown (the dataset has only admin codes).
- Place search calls the public OpenStreetMap Nominatim service, only when you press Draw (never while typing).

## Layout
`src/geo` math and geocoding, `src/cities` dataset and query, `src/map` Leaflet layers and handles, `src/ui` panels, `src/state.ts` store, `src/urlState.ts` share link, `scripts/build-cities.mjs` data build, `tests/` unit and e2e. Design notes live in `replica/`.

## Credits and licenses
See [ATTRIBUTION.md](ATTRIBUTION.md) and [PRIVACY.md](PRIVACY.md). Code license: [MIT](LICENSE). The city data and map data keep their own licenses (see ATTRIBUTION.md).
