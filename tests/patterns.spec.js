import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const names = [
  'Holly and ivy', 'Jingle bells', 'Christmas lights', 'Pine garland',
  'Candy canes', 'Snowflakes', 'Ornaments', 'Gingerbread', 'Wrapped gifts',
  'Stars', 'Red ribbon', 'Knitted Christmas pattern', 'Winter village', 'Dried orange garland',
];

async function choosePattern(page, name) {
  await page.getByRole('button', { name: 'Pattern brush', exact: true }).click();
  await page.getByRole('button', { name, exact: true }).click();
}

async function paint(page, points) {
  const bounds = await page.locator('#drawing').boundingBox();
  await page.mouse.move(bounds.x + points[0][0], bounds.y + points[0][1]);
  await page.mouse.down();
  for (const [x, y] of points.slice(1)) {
    await page.mouse.move(bounds.x + x, bounds.y + y, { steps: 10 });
  }
  await page.mouse.up();
}

async function image(page) {
  return page.locator('#drawing').evaluate(canvas => canvas.toDataURL());
}

async function maxAlpha(page) {
  return page.locator('#drawing').evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let maximum = 0;
    for (let index = 3; index < data.length; index += 4) maximum = Math.max(maximum, data[index]);
    return maximum;
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Pattern brush', exact: true })).toBeEnabled();
  await page.getByRole('slider', { name: 'Stroke size' }).fill('48');
  await page.getByRole('button', { name: 'Marker opacity', exact: true }).click();
  await page.getByRole('slider', { name: 'Marker opacity', exact: true }).fill('100');
  await page.keyboard.press('Escape');
});

test('paints all 14 distinct Christmas motifs and previews the actual artwork', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 950 });
  const hashes = new Set();
  for (const [index, name] of names.entries()) {
    await page.getByRole('button', { name: 'Pattern brush', exact: true }).click();
    const choices = page.getByRole('group', { name: 'Patterns', exact: true });
    await expect(choices.getByRole('button')).toHaveCount(14);
    const choice = choices.getByRole('button', { name, exact: true });
    expect(await choice.locator('img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    await choice.click();
    await expect(page.getByRole('button', { name: 'Pattern brush', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const x = index < 7 ? 80 : 530;
    const y = 55 + index % 7 * 90;
    await paint(page, [[x, y], [x + 290, y]]);
    const result = await page.locator('#drawing').evaluate((canvas, { x, y }) => {
      const sample = document.createElement('canvas');
      sample.width = 380;
      sample.height = 64;
      sample.getContext('2d').drawImage(canvas, x - 40, y - 32, 380, 64, 0, 0, 380, 64);
      const pixels = sample.getContext('2d').getImageData(0, 0, 380, 64).data;
      let colored = 0;
      for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3] > 100 && (pixels[index] !== pixels[index + 1] || pixels[index + 1] !== pixels[index + 2])) colored += 1;
      }
      return { colored, hash: sample.toDataURL() };
    }, { x, y });
    expect(result.colored, name).toBeGreaterThan(200);
    hashes.add(result.hash);
  }
  expect(hashes.size).toBe(14);
  await page.mouse.move(10, 10);
  await page.screenshot({ path: test.info().outputPath('christmas-pattern-gallery.png') });
});

test('follows curved strokes with evenly spaced patterns rather than painting the old straight segments', async ({ page }) => {
  await choosePattern(page, 'Stars');
  await page.locator('#drawing').evaluate(canvas => {
    canvas.setPointerCapture = () => {};
    const bounds = canvas.getBoundingClientRect();
    for (const [type, x, y] of [
      ['pointerdown', 100, 100], ['pointermove', 300, 100],
      ['pointermove', 300, 300], ['pointerup', 500, 300],
    ]) {
      canvas.dispatchEvent(new PointerEvent(type, {
        pointerId: 7, pointerType: 'pen', isPrimary: true, button: 0,
        clientX: bounds.x + x, clientY: bounds.y + y,
      }));
    }
  });
  const samples = await page.locator('#drawing').evaluate(canvas => {
    const context = canvas.getContext('2d');
    const count = (x, y, width, height) => {
      const data = context.getImageData(x, y, width, height).data;
      let count = 0;
      for (let index = 3; index < data.length; index += 4) if (data[index] > 0) count += 1;
      return count;
    };
    return {
      beforeBend: count(100, 80, 120, 40),
      curve: count(235, 105, 70, 95),
      afterBend: count(350, 275, 130, 50),
      unpaintedCorner: count(295, 95, 10, 10),
    };
  });
  expect(samples.beforeBend).toBeGreaterThan(200);
  expect(samples.curve).toBeGreaterThan(200);
  expect(samples.afterBend).toBeGreaterThan(200);
  expect(samples.unpaintedCorner).toBe(0);
});

test('preserves pattern choice and opacity through overlapping paths, history, erasing, resizing, clearing, and PNG export', async ({ page }) => {
  await choosePattern(page, 'Holly and ivy');
  await page.getByRole('button', { name: 'Marker opacity', exact: true }).click();
  await page.getByRole('slider', { name: 'Marker opacity', exact: true }).fill('50');
  await page.keyboard.press('Escape');
  await paint(page, [[100, 100], [500, 100], [100, 100]]);
  expect(await maxAlpha(page)).toBe(128);
  const holly = await image(page);
  await choosePattern(page, 'Jingle bells');
  await paint(page, [[100, 220], [500, 220]]);
  const both = await image(page);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await image(page)).toBe(holly);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  expect(await image(page)).toBe(both);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await paint(page, [[200, 60], [200, 140]]);
  expect(await image(page)).not.toBe(both);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await image(page)).toBe(both);
  await page.setViewportSize({ width: 800, height: 600 });
  await expect(page.locator('#drawing')).toHaveJSProperty('width', 588);
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(page.locator('#drawing')).toHaveJSProperty('width', 988);
  expect(await image(page)).toBe(both);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG', exact: true }).click(),
  ]);
  const bytes = await readFile(await download.path());
  const matches = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const source = document.querySelector('#drawing');
    const expected = document.createElement('canvas');
    expected.width = source.width;
    expected.height = source.height;
    const context = expected.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, expected.width, expected.height);
    context.drawImage(source, 0, 0);
    const reference = context.getImageData(0, 0, expected.width, expected.height).data;
    context.clearRect(0, 0, expected.width, expected.height);
    context.drawImage(image, 0, 0);
    const actual = context.getImageData(0, 0, expected.width, expected.height).data;
    return image.naturalWidth === source.width && image.naturalHeight === source.height
      && reference.every((value, index) => value === actual[index]);
  }, bytes.toString('base64'));
  expect(matches).toBe(true);
  await page.getByRole('button', { name: 'Erase drawing', exact: true }).click();
  expect(await maxAlpha(page)).toBe(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await image(page)).toBe(both);
});

test('fits the picker on narrow and short screens, supports keyboard choice, and restores the selected pattern', async ({ page }) => {
  const tool = page.getByRole('button', { name: 'Pattern brush', exact: true });
  const panel = page.getByRole('dialog', { name: 'Christmas patterns', exact: true });
  for (const viewport of [
    { width: 1200, height: 800 }, { width: 390, height: 844 },
    { width: 320, height: 568 }, { width: 844, height: 390 }, { width: 320, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await tool.click();
    await expect(panel).toBeVisible();
    await expect(panel).toHaveText('');
    await expect(panel.locator('.pattern-choice span')).toHaveCount(0);
    const bounds = await panel.boundingBox();
    expect(bounds.height).toBeLessThanOrEqual(viewport.width <= 600 ? 442 : 322);
    for (const choice of await panel.locator('.pattern-choice').all()) {
      expect((await choice.boundingBox()).height).toBeLessThanOrEqual(52);
    }
    expect(bounds.x).toBeGreaterThanOrEqual(12);
    expect(bounds.y).toBeGreaterThanOrEqual(12);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width - 12);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height - 12);
    const toolBounds = await tool.boundingBox();
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(toolBounds.y - 12);
    await panel.getByRole('button', { name: 'Dried orange garland', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(panel).toBeHidden();
    await expect(tool).toBeFocused();
    await tool.click();
    await expect(panel.getByRole('button', { name: 'Dried orange garland', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(tool).toHaveAttribute('aria-expanded', 'false');
    expect(await page.locator('.drawing-room').evaluate(room => room.scrollTop)).toBe(0);
  }
  await tool.click();
  await page.getByRole('button', { name: 'Marker', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: 'Marker', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('paints a pattern stamp with touch and scales it with the thickness control', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, hasTouch: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Pattern brush', exact: true })).toBeEnabled();
  await choosePattern(page, 'Candy canes');
  const widths = [];
  for (const size of [8, 48]) {
    await page.getByRole('slider', { name: 'Stroke size' }).fill(String(size));
    const bounds = await page.locator('#drawing').boundingBox();
    await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + 100);
    widths.push(await page.locator('#drawing').evaluate(canvas => {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let left = canvas.width;
      let right = 0;
      for (let index = 3; index < data.length; index += 4) {
        if (data[index] > 0) {
          const x = (index - 3) / 4 % canvas.width;
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
      }
      return right - left;
    }));
    await page.getByRole('button', { name: 'Erase drawing', exact: true }).click();
  }
  expect(widths[0]).toBeGreaterThan(0);
  expect(widths[1]).toBeGreaterThan(widths[0] * 4);
  await context.close();
});
