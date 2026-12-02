import { expect, test } from '@playwright/test';

/** Implemented today: the static client renders the kitchen with the software rasterizer. */
test.describe('E2E smoke (implemented)', () => {
  test('E2E-001 the page loads and renders frames', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('Huebound');
    await expect(page.locator('#status')).toContainText('ms/frame', { timeout: 20_000 });
    expect(errors).toEqual([]);
  });

  test('E2E-002 the canvas is not blank', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#status')).toContainText('ms/frame', { timeout: 20_000 });
    const distinct = await page.evaluate(() => {
      const c = document.getElementById('view') as HTMLCanvasElement;
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      const seen = new Set<number>();
      for (let i = 0; i < d.length; i += 400) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
      return seen.size;
    });
    expect(distinct).toBeGreaterThan(5);
  });

  test('E2E-003 dragging orbits the camera (image changes)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#status')).toContainText('ms/frame', { timeout: 20_000 });
    const snap = () => page.locator('#view').screenshot();
    const before = await snap();
    const box = (await page.locator('#view').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 200, box.y + box.height / 2, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    expect(Buffer.compare(before, await snap())).not.toBe(0);
  });
});
