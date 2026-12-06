import { expect, test } from '@playwright/test';
import { placeStandardOrder, setupStudent } from './helpers';

// Real tile-based tracking map: OSM basemap, restaurant/destination/courier
// markers, route geometry, controls, demo labeling, reload + mobile recovery.
test('tracking map: real tiles, markers, route, controls, reload, mobile', async ({ page }) => {
  await setupStudent(page, 'e2etrack');
  await placeStandardOrder(page, 'Plain Dosa');
  await page.getByRole('button', { name: 'View order' }).click();
  await page.waitForURL(/#\/track\//, { timeout: 15000 });

  const map = page.getByRole('application', { name: 'Delivery tracking map' });
  await expect(map).toBeVisible({ timeout: 30000 });
  // Real tile layer is configured (attribution renders even before tiles load).
  await expect(page.getByText('OpenStreetMap').first()).toBeVisible({ timeout: 30000 });
  // Restaurant + destination + simulated courier markers and the route line.
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(3, { timeout: 30000 });
  await expect(map.locator('.leaflet-overlay-pane path').first()).toBeVisible({ timeout: 30000 });
  await expect(page.getByText('Demo delivery partner — simulated')).toBeVisible();

  // Map controls operate without errors.
  await page.getByRole('button', { name: 'Fit route' }).click();
  await page.getByRole('button', { name: 'Recenter on courier' }).click();
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(3);

  // Demo stepper advances the backend-confirmed state; the courier marker
  // (last marker) follows the deterministic status fraction along the route.
  const courierPos = async (): Promise<string | null> => {
    const box = await map.locator('.leaflet-marker-icon').last().boundingBox();
    return box ? `${Math.round(box.x)},${Math.round(box.y)}` : null;
  };
  const before = await courierPos();
  expect(before).not.toBeNull();
  await page.getByRole('button', { name: 'Simulate next step' }).click();
  await expect(page.getByText('Demo delivery partner — simulated')).toBeVisible({ timeout: 20000 });
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(3, { timeout: 20000 });
  await expect.poll(courierPos, { timeout: 15000 }).not.toBe(before);

  // Reload: tracking recovers with the map intact.
  await page.reload();
  const mapAfterReload = page.getByRole('application', { name: 'Delivery tracking map' });
  await expect(mapAfterReload).toBeVisible({ timeout: 30000 });
  await expect(mapAfterReload.locator('.leaflet-marker-icon')).toHaveCount(3, { timeout: 30000 });

  // Responsive viewports: the map keeps usable dimensions and markers.
  for (const [width, height] of [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [430, 932], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await expect(mapAfterReload).toBeVisible({ timeout: 15000 });
    const box = await mapAfterReload.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(200);
    expect(box!.height).toBeGreaterThan(200);
    await expect(mapAfterReload.locator('.leaflet-marker-icon')).toHaveCount(3, { timeout: 15000 });
  }
});

// Rules-of-Hooks regression: no hook-order crash across loading, data,
// reload and navigation transitions on the tracking page.
test('tracking page renders without hook-order errors', async ({ page }) => {
  const crashes: string[] = [];
  const hookCrash = /(order of Hooks|Rendered more hooks|Minified React error #310)/;
  page.on('console', (msg) => {
    if (msg.type() === 'error' && hookCrash.test(msg.text())) crashes.push(msg.text().slice(0, 200));
  });
  page.on('pageerror', (err) => {
    if (hookCrash.test(String(err && err.message))) crashes.push(String(err && err.message).slice(0, 200));
  });
  await setupStudent(page, 'e2etrackhooks');
  await placeStandardOrder(page, 'Plain Dosa');
  await page.getByRole('button', { name: 'View order' }).click();
  await page.waitForURL(/#\/track\//, { timeout: 15000 });
  // Loading -> data: the crash previously fired on this exact transition.
  await expect(page.getByRole('application', { name: 'Delivery tracking map' })).toBeVisible({ timeout: 30000 });
  // Reload, navigate away and back, then reload again.
  await page.reload();
  await expect(page.getByRole('application', { name: 'Delivery tracking map' })).toBeVisible({ timeout: 30000 });
  await page.goto('/#/home');
  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).first()).toBeVisible({ timeout: 20000 });
  await page.goBack();
  await page.waitForURL(/#\/track\//, { timeout: 15000 });
  await expect(page.getByRole('application', { name: 'Delivery tracking map' })).toBeVisible({ timeout: 30000 });
  expect(crashes).toEqual([]);
});

// Routing outage degrades only the route layer: basemap, markers and the
// labelled demo fallback stay visible instead of a blank unavailable panel.
test('tracking map survives OSRM failure with demo fallback', async ({ page }) => {
  await page.route('https://router.project-osrm.org/**', (route) => route.abort('failed'));
  await setupStudent(page, 'e2etrackosrm');
  await placeStandardOrder(page, 'Plain Dosa');
  await page.getByRole('button', { name: 'View order' }).click();
  await page.waitForURL(/#\/track\//, { timeout: 15000 });

  const map = page.getByRole('application', { name: 'Delivery tracking map' });
  await expect(map).toBeVisible({ timeout: 30000 });
  await expect(page.getByText('OpenStreetMap').first()).toBeVisible({ timeout: 30000 });
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(3, { timeout: 30000 });
  await expect(map.locator('.leaflet-overlay-pane path').first()).toBeVisible({ timeout: 30000 });
  await expect(page.getByText('Demo route — not road-accurate')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('Map is unavailable right now.')).toBeHidden();
});
