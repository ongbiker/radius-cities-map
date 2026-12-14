import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ status: 204, body: '' }));
});

test('manifest is valid and its icons exist', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const m = await (await request.get(new URL(href!, page.url()).href)).json();
  expect(m.display).toBe('standalone');
  expect(m.name).toBeTruthy();
  for (const i of m.icons) expect((await request.get(new URL(i.src, page.url()).href)).status()).toBe(200);
  expect(m.icons.some((i: any) => i.sizes === '192x192')).toBe(true);
  expect(m.icons.some((i: any) => i.sizes === '512x512')).toBe(true);
});

test('service worker registers and the app works offline', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  // first load must have fetched the data; reload so the worker controls the page
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.click('[data-tab=coord]');
  await page.fill('#lat', '13.719823'); await page.fill('#lng', '100.539564');
  await page.click('#form-coord button');
  await expect(page.locator('#summary')).toContainText('17 cities');   // also warms the data cache

  await context.setOffline(true);
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Radius Cities Map');
  await page.click('[data-tab=coord]');
  await page.fill('#lat', '51.5074'); await page.fill('#lng', '-0.1278'); await page.fill('#radius', '30');
  await page.click('#form-coord button');
  await expect(page.locator('#summary')).toContainText('within 30 km');
  await expect(page.locator('#table tbody tr').first()).toBeVisible();
  await context.setOffline(false);
});

test('Edge reports no installability errors', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // Playwright contexts are incognito-like, which Edge reports as a blocker; anything else is a real problem
  expect(installabilityErrors.map((e: any) => e.errorId).filter((id: string) => id !== 'in-incognito')).toEqual([]);
});
