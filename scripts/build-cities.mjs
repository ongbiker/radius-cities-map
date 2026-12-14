// Builds public/data/cities.json from the all-the-cities package (GeoNames, CC BY 4.0).
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const all = require('all-the-cities');
const rows = all
  .filter((c) => c.population >= 1000)
  .map((c) => [c.name, c.country, c.adminCode || '', +c.loc.coordinates[1].toFixed(4), +c.loc.coordinates[0].toFixed(4), c.population])
  .sort((a, b) => b[5] - a[5]);
mkdirSync('public/data', { recursive: true });
writeFileSync('public/data/cities.json', JSON.stringify(rows));
console.log('cities:', rows.length);
