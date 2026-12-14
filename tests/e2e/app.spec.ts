import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Only localhost is allowed; map tiles and geocoder are stubbed.
test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => {
    const u = route.request().url();
    if (u.includes('nominatim')) return route.fulfill({ json: [{ lat: '51.5074', lon: '-0.1278', display_name: 'London' }] });
    return route.fulfill({ status: 204, body: '' });
  });
  await page.goto('/');
});

const drawCoord = async (page: Page, lat: string, lng: string) => {
  await page.click('[data-tab=coord]');
  await page.fill('#lat', lat); await page.fill('#lng', lng);
  await page.click('#form-coord button');
};

test('desktop layout: map left, panel right', async ({ page }) => {
  const m = await page.locator('#map').boundingBox(), p = await page.locator('.panel').boundingBox();
  expect(m!.x).toBeLessThan(p!.x);
  expect(Math.round(p!.width)).toBe(360);
  expect(m!.height).toBeGreaterThan(600);
});

test('empty state before drawing', async ({ page }) => {
  await expect(page.locator('#summary')).toHaveText('Draw a circle to see cities.');
  await expect(page.locator('#btn-csv')).toBeDisabled();
});

test('click map draws a circle and lists cities', async ({ page }) => {
  await page.fill('#radius', '500');
  await page.locator('#map').click({ position: { x: 600, y: 400 } });
  await expect(page.locator('.chip')).toHaveCount(1);
  await expect(page.locator('#summary')).toContainText('within 500 km');
  await expect(page.locator('.leaflet-interactive').first()).toBeVisible();
});

test('lat/lng: Bangkok 50 km finds Bangkok first', async ({ page }) => {
  await drawCoord(page, '13.719823', '100.539564');
  await expect(page.locator('#summary')).toContainText('cities within 50 km');
  // default sort is nearest first
  await expect(page.locator('#table tbody tr').first()).toContainText('Bangkok');
  await page.click('th [data-sort=distM]'); // toggles to farthest first
  await expect(page.locator('#table tbody tr').first()).not.toContainText('Bangkok');
});

test('unit toggle converts the value', async ({ page }) => {
  await page.fill('#radius', '100');
  await page.click('[data-unit=mi]');
  expect(+(await page.inputValue('#radius'))).toBeCloseTo(62.14, 1);
  await page.click('[data-unit=km]');
  expect(+(await page.inputValue('#radius'))).toBeCloseTo(100, 0);
});

test('min population filter changes the result count', async ({ page }) => {
  await drawCoord(page, '13.719823', '100.539564');
  await expect(page.locator('#summary')).toContainText('cities within');
  const n15 = await page.locator('#table tbody tr').count();
  await page.selectOption('#minpop', '1000');
  await expect.poll(() => page.locator('#table tbody tr').count()).toBeGreaterThan(n15);
});

test('name filter narrows the table', async ({ page }) => {
  await drawCoord(page, '13.719823', '100.539564');
  await expect(page.locator('#table tbody tr').first()).toBeVisible();
  await page.fill('#filter', 'bangkok');
  await expect(page.locator('#table tbody tr')).toHaveCount(1);
});

test('invalid radius shows an error and draws nothing', async ({ page }) => {
  await page.fill('#radius', '0');
  await expect(page.locator('#radius-msg')).toContainText('Enter a radius');
  await drawCoord(page, '10', '10');
  await expect(page.locator('.chip')).toHaveCount(0);
});

test('invalid coordinates show an error', async ({ page }) => {
  await page.click('[data-tab=coord]');
  await page.evaluate(() => { for (const id of ['lat', 'lng']) document.getElementById(id)!.removeAttribute('required'); });
  await page.fill('#lat', '123'); await page.fill('#lng', '10');
  await page.evaluate(() => document.querySelectorAll('input[min],input[max]').forEach((i) => { i.removeAttribute('min'); i.removeAttribute('max'); }));
  await page.click('#form-coord button');
  await expect(page.locator('#center-msg')).toContainText('Latitude must be');
});

test('place search (stubbed geocoder) draws at London', async ({ page }) => {
  await page.click('[data-tab=name]');
  await page.fill('#place', 'London');
  await page.click('#form-name button');
  await expect(page.locator('.chip')).toHaveCount(1, { timeout: 8000 });
  await expect(page.locator('#summary')).toContainText('51.5074, -0.1278');
});

test('multiple circles, clear last, clear map, marker toggle', async ({ page }) => {
  await drawCoord(page, '13.7', '100.5'); await drawCoord(page, '51.5', '-0.12');
  await expect(page.locator('.chip')).toHaveCount(2);
  const centers = page.locator('.leaflet-overlay-pane path[fill="#16222b"]');
  await expect(centers).toHaveCount(2);
  await page.uncheck('#marker');
  await expect(centers).toHaveCount(0);
  await page.check('#marker');
  await expect(centers).toHaveCount(2);
  await page.click('#btn-last');
  await expect(page.locator('.chip')).toHaveCount(1);
  await page.click('#btn-clear');
  await expect(page.locator('.chip')).toHaveCount(0);
  await expect(page.locator('#summary')).toHaveText('Draw a circle to see cities.');
});

test('selecting a chip switches the results', async ({ page }) => {
  await drawCoord(page, '13.7', '100.5'); await drawCoord(page, '51.5', '-0.12');
  await expect(page.locator('#summary')).toContainText('51.5000');
  await page.locator('.chip').first().click();
  await expect(page.locator('#summary')).toContainText('13.7000');
});

test('CSV export downloads the visible rows', async ({ page }) => {
  await drawCoord(page, '13.719823', '100.539564');
  await expect(page.locator('#btn-csv')).toBeEnabled();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-csv')]);
  const text = readFileSync(await dl.path(), 'utf8');
  expect(text.split('\n')[0]).toContain('City');
  expect(text).toContain('Bangkok');
});

test('row click flies the map to the city', async ({ page }) => {
  await drawCoord(page, '13.719823', '100.539564');
  const before = await page.locator('#map .leaflet-tile-pane').boundingBox();
  await page.locator('#table tbody tr').nth(3).click();
  await expect(page.locator('.leaflet-tooltip')).toBeVisible({ timeout: 8000 });
  expect(before).not.toBeNull();
});

test('huge radius caps the list at 500', async ({ page }) => {
  await page.fill('#radius', '10000');
  await drawCoord(page, '20', '0');
  await page.selectOption('#minpop', '1000');
  await expect(page.locator('#summary')).toContainText('showing nearest 500');
  await expect(page.locator('#table tbody tr')).toHaveCount(500);
});

test('no console errors on load', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.reload();
  expect(errs).toEqual([]);
});

test('map click draws even when another tab is selected', async ({ page }) => {
  await page.click('[data-tab=coord]');
  await page.locator('#map').click({ position: { x: 500, y: 300 } });
  await expect(page.locator('.chip')).toHaveCount(1);
});

test('clicking an existing circle selects it and does not draw a new one', async ({ page }) => {
  await page.fill('#radius', '3000');
  await drawCoord(page, '20', '0');
  await page.click('[data-tab=map]');
  await expect(page.locator('.chip')).toHaveCount(1);
  const box = await page.locator('.leaflet-overlay-pane path.leaflet-interactive').first().boundingBox();
  // click near the stroke-free interior of the polygon: centre of its bounding box
  await page.locator('#map').click({ position: { x: box!.x + box!.width / 2 - (await page.locator('#map').boundingBox())!.x, y: box!.y + box!.height / 2 - (await page.locator('#map').boundingBox())!.y } });
  await expect(page.locator('.chip')).toHaveCount(1);
});

test('map has a crosshair cursor', async ({ page }) => {
  expect(await page.locator('#map').evaluate((el) => getComputedStyle(el).cursor)).toBe('crosshair');
});

test('URL updates after drawing and restores the circle on reload', async ({ page }) => {
  await page.click('[data-unit=mi]');
  await drawCoord(page, '13.719823', '100.539564');
  await expect(page.locator('.chip')).toHaveCount(1);
  await expect.poll(() => page.url()).toContain('c=13.71982%2C100.53956%2C');
  const url = page.url();
  await page.goto(url);
  await expect(page.locator('.chip')).toHaveCount(1);
  await expect(page.locator('#summary')).toContainText('cities within');
  await expect(page.locator('[data-unit=mi]')).toHaveAttribute('aria-pressed', 'true');
});

test('multiple circles and min population survive a reload', async ({ page }) => {
  await page.selectOption('#minpop', '5000');
  await drawCoord(page, '13.7', '100.5'); await drawCoord(page, '51.5', '-0.12');
  await expect.poll(() => page.url()).toContain('%7E');
  await page.goto(page.url());
  await expect(page.locator('.chip')).toHaveCount(2);
  await expect(page.locator('#minpop')).toHaveValue('5000');
});

test('bad URL parameters are ignored safely', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('/?c=999,0,5~x,y,z&u=zz&p=7');
  await expect(page.locator('.chip')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('very large radius (7367 km) draws and finds cities with no errors', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.fill('#radius', '7367');
  await drawCoord(page, '13.719823', '100.539564');
  await expect(page.locator('#summary')).toContainText('7367 km');
  await expect(page.locator('.chip')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('place search with several matches shows a picker', async ({ page }) => {
  await page.route(/nominatim/, (r) => r.fulfill({ json: [
    { lat: '48.85', lon: '2.35', display_name: 'Paris, France' },
    { lat: '33.66', lon: '-95.55', display_name: 'Paris, Texas, USA' },
    { lat: '36.30', lon: '-88.32', display_name: 'Paris, Tennessee, USA' } ] }));
  await page.click('[data-tab=name]');
  await page.fill('#place', 'Paris');
  await page.click('#form-name button');
  await expect(page.locator('#matches button')).toHaveCount(3);
  await expect(page.locator('.chip')).toHaveCount(0);
  await page.locator('#matches button', { hasText: 'Texas' }).click();
  await expect(page.locator('.chip')).toHaveCount(1);
  await expect(page.locator('#summary')).toContainText('33.6600, -95.5500');
  await expect(page.locator('#matches')).toBeHidden();
});

test('place search typing does not call the geocoder', async ({ page }) => {
  let calls = 0; await page.route(/nominatim/, (r) => { calls++; r.fulfill({ json: [] }); });
  await page.click('[data-tab=name]');
  await page.locator('#place').pressSequentially('Londo', { delay: 30 });
  await page.waitForTimeout(1500);
  expect(calls).toBe(0);
});

test('place search with no match shows an error', async ({ page }) => {
  await page.route(/nominatim/, (r) => r.fulfill({ json: [] }));
  await page.click('[data-tab=name]'); await page.fill('#place', 'zzzzqqq'); await page.click('#form-name button');
  await expect(page.locator('#center-msg')).toContainText('No place found');
});

test('metres and feet units convert and calculate', async ({ page }) => {
  await page.fill('#radius', '1');
  await page.click('[data-unit=m]');
  expect(+(await page.inputValue('#radius'))).toBeCloseTo(1000, 0);
  await page.click('[data-unit=ft]');
  expect(+(await page.inputValue('#radius'))).toBeCloseTo(3280.84, 1);
  await page.fill('#radius', '3280.84');
  await drawCoord(page, '13.7', '100.5');
  await expect(page.locator('.chip')).toContainText('3280.8 ft');
  await expect(page.locator('#summary')).toContainText('within 3280.8 ft');
});

test('circle stats show circumference and area', async ({ page }) => {
  await page.fill('#radius', '10');
  await drawCoord(page, '13.7', '100.5');
  const st = page.locator('#stats');
  await expect(st).toBeVisible();
  await expect(st).toContainText('62.83 km');   // 2*pi*10
  await expect(st).toContainText('314 km');        // pi*100 km2
  await expect(st).toContainText('13.700000, 100.500000');
  await page.click('#btn-clear');
  await expect(st).toBeHidden();
});

test('fullscreen button and labels overlay exist', async ({ page }) => {
  await expect(page.locator('.fs-btn')).toBeVisible();
  await page.hover('.leaflet-control-layers');
  await expect(page.locator('.leaflet-control-layers-overlays')).toContainText('Labels');
  await page.locator('.leaflet-control-layers-overlays input').check();
  await expect(page.locator('.leaflet-layer').nth(1)).toBeAttached();
});

// wait until the fit-to-circle animation has finished so coordinates are stable
async function settled(page: Page, sel: string) {
  let prev = '';
  await expect.poll(async () => { const b = await page.locator(sel).boundingBox(); const cur = JSON.stringify(b); const ok = cur === prev; prev = cur; return ok; }, { intervals: [250], timeout: 8000 }).toBe(true);
  return (await page.locator(sel).boundingBox())!;
}

test('dragging the size handle resizes the circle and updates the radius field', async ({ page }) => {
  await page.fill('#radius', '1000');
  await drawCoord(page, '20', '0');
  const h = page.locator('.handle.h-size');
  await expect(h).toBeVisible();
  const b = await settled(page, '.handle.h-size');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x - 120, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => +(await page.inputValue('#radius'))).toBeLessThan(900);
  await expect(page.locator('.chip')).toHaveCount(1);
  await expect(page.locator('#summary')).not.toContainText('within 1000 km');
});

test('dragging the move handle moves the center', async ({ page }) => {
  await page.fill('#radius', '1000');
  await drawCoord(page, '20', '0');
  const h = page.locator('.handle.h-move');
  const b = await settled(page, '.handle.h-move');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 80, b.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('#stats')).not.toContainText('20.000000, 0.000000');
  await expect(page.locator('.chip')).toHaveCount(1);
});

test('edge mode: 7367 km from Bangkok finds Melbourne and hides nearby cities', async ({ page }) => {
  await page.fill('#radius', '7367');
  await drawCoord(page, '13.719823', '100.539564');
  await expect(page.locator('#summary')).toContainText('cities within 7367 km');
  await expect(page.locator('#ringpct')).toBeDisabled();
  await page.check('#ring');
  await expect(page.locator('#ringpct')).toBeEnabled();
  await expect(page.locator('#summary')).toContainText('cities at 7367 km');
  await expect(page.locator('.ring-col').first()).toBeVisible();
  await expect(page.locator('#table tbody tr', { hasText: 'Melbourne' }).first()).toBeVisible();
  await expect(page.locator('#table tbody tr', { hasText: 'Bangkok' })).toHaveCount(0);
  // closest to the edge first: first row's "off edge" is no larger than the last row's
  const off = async (i: number) => parseFloat((await page.locator('#table tbody tr').nth(i).locator('td').last().innerText()).replace(/,/g, ''));
  const n = await page.locator('#table tbody tr').count();
  expect(await off(0)).toBeLessThanOrEqual(await off(n - 1));
});

test('edge mode: tolerance changes the result count, CSV gets the extra column, URL restores it', async ({ page }) => {
  await page.fill('#radius', '7367');
  await drawCoord(page, '13.719823', '100.539564');
  await page.check('#ring');
  await expect(page.locator('#summary')).toContainText('cities at');
  const countOf = async () => +(((await page.locator('#summary').innerText()).match(/^([\d,]+) cities/) ?? [])[1]?.replace(/,/g, '') ?? 0);
  const narrow = await countOf();
  await page.selectOption('#ringpct', '5');
  await expect.poll(countOf).toBeGreaterThan(narrow);
  await page.selectOption('#ringpct', '0.5');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-csv')]);
  expect((readFileSync(await dl.path(), 'utf8').split('\n')[0])).toContain('Off edge');
  await expect.poll(() => page.url()).toContain('e=0.5');
  await page.goto(page.url());
  await expect(page.locator('#ring')).toBeChecked();
  await expect(page.locator('#summary')).toContainText('cities at');
  await page.uncheck('#ring');
  await expect(page.locator('#summary')).toContainText('cities within');
  await expect(page.locator('.ring-col').first()).toBeHidden();
});

test('edge mode with 1,000,000+ shows only big cities: Melbourne and Odessa for 7367 km from Bangkok', async ({ page }) => {
  await page.fill('#radius', '7367');
  await drawCoord(page, '13.719823', '100.539564');
  await page.check('#ring');
  await page.selectOption('#minpop', '1000000');
  await expect(page.locator('#table tbody tr', { hasText: 'Melbourne' })).toHaveCount(1);
  await expect(page.locator('#table tbody tr', { hasText: 'Odessa' })).toHaveCount(1);
  await expect(page.locator('#table tbody tr', { hasText: 'Southbank' })).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#minpop')).toHaveValue('1000000');
});
