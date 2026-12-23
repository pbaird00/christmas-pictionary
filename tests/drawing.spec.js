import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function setSize(page, value) {
  await page.getByRole('slider', { name: 'Stroke size' }).fill(String(value));
}

async function setOpacity(page, value) {
  await page.getByRole('button', { name: 'Marker opacity', exact: true }).click();
  await page.getByRole('slider', { name: 'Marker opacity', exact: true }).fill(String(value));
  await page.keyboard.press('Escape');
}

async function draw(page, from, to) {
  const bounds = await page.locator('canvas').boundingBox();
  await page.mouse.move(bounds.x + from[0], bounds.y + from[1]);
  await page.mouse.down();
  await page.mouse.move(bounds.x + to[0], bounds.y + to[1], { steps: 20 });
  await page.mouse.up();
}

async function pixel(page, x, y) {
  return page.locator('canvas').evaluate((canvas, point) => {
    const ratio = canvas.width / canvas.getBoundingClientRect().width;
    return [...canvas.getContext('2d').getImageData(
      Math.round(point.x * ratio), Math.round(point.y * ratio), 1, 1,
    ).data];
  }, { x, y });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Marker', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await setOpacity(page, 100);
});

test('shows the white title in loaded rounded and festive fonts without overlapping the page', async ({ page }) => {
  const heading = page.getByRole('heading', { level: 1, name: 'BAIRD Christmas Pictionary' });
  await expect(heading).toBeVisible();
  await expect(heading).toHaveCSS('color', 'rgb(255, 255, 255)');
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => [...document.fonts]
    .map(font => ({ family: font.family.replaceAll('"', ''), status: font.status })));
  expect(fonts).toEqual(expect.arrayContaining([
    { family: 'Fredoka', status: 'loaded' },
    { family: 'Mountains of Christmas', status: 'loaded' },
  ]));
  for (const viewport of [
    { width: 1200, height: 800 }, { width: 390, height: 844 },
    { width: 320, height: 568 }, { width: 844, height: 390 },
    { width: 320, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    const paper = await page.locator('.paper').boundingBox();
    const title = await heading.boundingBox();
    expect(title.y).toBeGreaterThanOrEqual(0);
    expect(paper.y - title.y - title.height).toBeGreaterThanOrEqual(12);
    for (const text of await heading.locator('span').all()) {
      const bounds = await text.boundingBox();
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
    }
  }
});

test('draws opaque black marker lines and dots with four drawing tools', async ({ page }) => {
  await expect(page.getByRole('group', { name: 'Drawing tools' }).getByRole('button')).toHaveCount(4);
  await expect(page.locator('.tools span')).toHaveCount(0);
  await expect(page.getByRole('slider')).toHaveValue('18');
  await expect(page.locator('.size-thumb')).toHaveCSS('width', '18px');
  await draw(page, [100, 100], [300, 100]);
  expect(await pixel(page, 150, 108)).toEqual([0, 0, 0, 255]);
  expect(await pixel(page, 150, 110)).toEqual([0, 0, 0, 0]);
  await draw(page, [200, 50], [200, 150]);
  expect(await pixel(page, 150, 100)).toEqual([0, 0, 0, 255]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 255]);
  await draw(page, [350, 100], [350, 100]);
  expect(await pixel(page, 350, 100)).toEqual([0, 0, 0, 255]);
  expect(await pixel(page, 150, 120)).toEqual([0, 0, 0, 0]);
});

test('changes stroke thickness and erases only the selected area', async ({ page }) => {
  await setSize(page, 8);
  await draw(page, [100, 100], [300, 100]);
  expect(await pixel(page, 150, 105)).toEqual([0, 0, 0, 0]);
  await setSize(page, 32);
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', '32 pixels');
  await draw(page, [100, 180], [300, 180]);
  expect(await pixel(page, 150, 190)).toEqual([0, 0, 0, 255]);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await draw(page, [200, 150], [200, 210]);
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 0]);
  expect(await pixel(page, 150, 180)).toEqual([0, 0, 0, 255]);
  await page.getByRole('button', { name: 'Marker', exact: true }).click();
  await draw(page, [200, 170], [200, 190]);
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 230]);
});

test('preserves drawing and erasing when the page resizes', async ({ page }) => {
  const before = await page.locator('canvas').boundingBox();
  await setSize(page, 32);
  await draw(page, [100, 180], [300, 180]);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await draw(page, [200, 150], [200, 210]);
  await page.setViewportSize({ width: 800, height: 600 });
  await expect.poll(async () => page.locator('canvas').evaluate(
    canvas => canvas.width,
  )).toBe(588);
  const after = await page.locator('canvas').boundingBox();
  expect(await pixel(page, 150 / before.width * after.width, 180 / before.height * after.height)).toEqual([0, 0, 0, 255]);
  expect(await pixel(page, 200 / before.width * after.width, 180 / before.height * after.height)).toEqual([0, 0, 0, 0]);
});

test('fits narrow and short windows and accepts touch drawing', async ({ page }) => {
  for (const viewport of [{ width: 1200, height: 800 }, { width: 601, height: 800 }, { width: 390, height: 844 }, { width: 320, height: 568 }, { width: 390, height: 390 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    for (const selector of ['canvas', '.stroke-control', '.history-controls', '.color-palette', '.download-button']) {
      const bounds = await page.locator(selector).boundingBox();
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
    }
    const palette = await page.locator('.color-palette').boundingBox();
    const paper = await page.locator('.paper').boundingBox();
    expect(palette.x).toBeGreaterThan(paper.x + paper.width);
    for (const swatch of await page.locator('.color-swatch').all()) {
      const bounds = await swatch.boundingBox();
      const diameter = viewport.width <= 600 || viewport.height <= 600 ? 30 : 35;
      expect(bounds.width).toBe(diameter);
      expect(bounds.height).toBe(diameter);
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
    }
    for (const button of await page.locator('.history-button').all()) {
      const bounds = await button.boundingBox();
      const diameter = viewport.width <= 600 || viewport.height <= 450 ? 30 : 40;
      expect(bounds.width).toBe(diameter);
      expect(bounds.height).toBe(diameter);
    }
    const history = await page.locator('.history-controls').boundingBox();
    const tools = await page.locator('.tools').boundingBox();
    const gap = viewport.width <= 380 ? 2 : viewport.width <= 600 ? 3 : viewport.width <= 760 ? 4 : 6;
    const toolsWidth = viewport.width <= 380 ? 135 : viewport.width <= 600 ? 172 : viewport.width <= 760 ? 235 : 273;
    await expect(page.locator('.tools')).toHaveCSS('gap', `${gap}px`);
    expect(tools.width).toBe(toolsWidth);
    expect(history.x + history.width).toBeLessThan(tools.x);
    const download = await page.locator('.download-button').boundingBox();
    expect(download.x).toBeGreaterThan(tools.x + tools.width);
    expect(download.y).toBe(history.y);
    let previousTool = null;
    for (const tool of await page.locator('.tools button').all()) {
      const paper = await page.locator('.paper').boundingBox();
      const button = await tool.boundingBox();
      if (previousTool) expect(button.x - previousTool.x - previousTool.width).toBeCloseTo(gap);
      previousTool = button;
      expect(button.y - paper.y - paper.height).toBe(12);
      const illustration = await tool.locator('svg').boundingBox();
      expect(illustration.y).toBeGreaterThanOrEqual(0);
      expect(illustration.y).toBeLessThan(viewport.height);
      expect(illustration.y + illustration.height).toBeGreaterThan(viewport.height);
    }
    const lettering = await page.locator('.eraser text').boundingBox();
    expect(lettering.y).toBeLessThan(viewport.height);
    expect(lettering.y + lettering.height).toBeGreaterThan(viewport.height);
  }
  await page.locator('canvas').evaluate(canvas => {
    const bounds = canvas.getBoundingClientRect();
    // Synthetic touch events do not own a native pointer capture.
    canvas.setPointerCapture = () => {};
    for (const [type, x] of [['pointerdown', 80], ['pointermove', 180], ['pointerup', 180]]) {
      canvas.dispatchEvent(new PointerEvent(type, {
        pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0,
        clientX: bounds.x + x, clientY: bounds.y + 80,
      }));
    }
  });
  expect(await pixel(page, 120, 80)).toEqual([0, 0, 0, 255]);
  await expect(page.locator('.stroke-cursor')).toBeHidden();
});

test('centers a circular cursor at the actual marker and eraser size', async ({ page }) => {
  const cursor = page.locator('.stroke-cursor');
  await expect(cursor).toBeHidden();
  for (const tool of ['Marker', 'Eraser']) {
    await page.getByRole('button', { name: tool, exact: true }).click();
    for (const diameter of [8, 24, 48]) {
      await setSize(page, diameter);
      await page.mouse.move(400, 300);
      await expect(cursor).toBeVisible();
      await expect(page.locator('canvas')).toHaveCSS('cursor', 'none');
      const bounds = await cursor.boundingBox();
      expect(bounds.width).toBe(diameter);
      expect(bounds.height).toBe(diameter);
      expect(bounds.x + bounds.width / 2).toBe(400);
      expect(bounds.y + bounds.height / 2).toBe(300);
      await page.mouse.down();
      await page.mouse.move(420, 320);
      await expect(cursor).toBeVisible();
      await page.mouse.up();
      await page.mouse.move(0, 0);
      await expect(cursor).toBeHidden();
    }
  }
});

test('rounds sparse pointer samples into an opaque curve while drawing', async ({ page }) => {
  await setSize(page, 12);
  const bounds = await page.locator('canvas').boundingBox();
  await page.mouse.move(bounds.x + 100, bounds.y + 100);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 200, bounds.y + 100);
  await page.mouse.move(bounds.x + 200, bounds.y + 200);
  expect(await pixel(page, 175, 113)).toEqual([0, 0, 0, 255]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);
  expect(await pixel(page, 200, 200)).toEqual([0, 0, 0, 255]);
  await page.mouse.up();
  expect(await pixel(page, 175, 113)).toEqual([0, 0, 0, 255]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);

  await page.setViewportSize({ width: 800, height: 600 });
  await expect(page.locator('canvas')).toHaveJSProperty('width', 588);
  const resized = await page.locator('canvas').boundingBox();
  expect(await pixel(page, 175 / bounds.width * resized.width, 113 / bounds.height * resized.height))
    .toEqual([0, 0, 0, 255]);
});

test('erases along the same smooth curve without retaining the old straight tip', async ({ page }) => {
  await setSize(page, 48);
  await draw(page, [100, 112], [250, 112]);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await setSize(page, 12);
  const bounds = await page.locator('canvas').boundingBox();
  await page.mouse.move(bounds.x + 100, bounds.y + 100);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 200, bounds.y + 100);
  await page.mouse.move(bounds.x + 200, bounds.y + 200);
  expect(await pixel(page, 175, 113)).toEqual([0, 0, 0, 0]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 255]);
  await page.mouse.up();
  expect(await pixel(page, 175, 113)).toEqual([0, 0, 0, 0]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 255]);
});

test('matches the draggable circle to the marker diameter with an 8 px minimum', async ({ page }) => {
  const slider = page.getByRole('slider', { name: 'Stroke size' });
  const thumb = page.locator('.size-thumb');
  await expect(page.locator('.stroke-control')).toHaveText('');
  await slider.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await expect(slider).toHaveValue('8');

  for (const viewport of [{ width: 1200, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const diameter of [8, 24, 48]) {
      await setSize(page, diameter);
      const bounds = await thumb.boundingBox();
      expect(bounds.width).toBe(diameter);
      expect(bounds.height).toBe(diameter);
      await draw(page, [100, 100], [100, 100]);
      expect(await pixel(page, 100 + diameter / 2 - 2, 100)).toEqual([0, 0, 0, 255]);
      expect(await pixel(page, 100 + diameter / 2 + 2, 100)).toEqual([0, 0, 0, 0]);
    }

    await setSize(page, 8);
    const start = await thumb.boundingBox();
    const track = await slider.boundingBox();
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(track.x + track.width / 2, track.y + 24, { steps: 20 });
    await page.mouse.up();
    await expect(slider).toHaveValue('48');
    await expect(thumb).toHaveCSS('width', '48px');
  }
});

test('scrolls stroke size up and down with matching slider, cursor, and drawn width', async ({ page }) => {
  const slider = page.getByRole('slider', { name: 'Stroke size' });
  const thumb = page.locator('.size-thumb');
  await page.locator('canvas').hover();
  const before = await thumb.boundingBox();
  await page.mouse.wheel(0, -120);
  await expect(slider).toHaveValue('21');
  await expect(thumb).toHaveCSS('width', '21px');
  await expect(page.locator('.stroke-cursor')).toHaveCSS('width', '21px');
  const after = await thumb.boundingBox();
  expect(after.y + after.height / 2).toBeLessThan(before.y + before.height / 2);
  await page.mouse.wheel(0, 80);
  await expect(slider).toHaveValue('19');
  await slider.hover();
  await page.mouse.wheel(0, -10000);
  await expect(slider).toHaveValue('48');
  await draw(page, [100, 100], [300, 100]);
  expect(await pixel(page, 150, 122)).toEqual([0, 0, 0, 255]);
  expect(await pixel(page, 150, 125)).toEqual([0, 0, 0, 0]);
  await page.mouse.wheel(0, 10000);
  await expect(slider).toHaveValue('8');
  await draw(page, [100, 180], [300, 180]);
  expect(await pixel(page, 150, 182)).toEqual([0, 0, 0, 255]);
  expect(await pixel(page, 150, 185)).toEqual([0, 0, 0, 0]);
  expect(await page.locator('.drawing-room').evaluate(room => room.scrollTop)).toBe(0);
});

test('accumulates fine trackpad scrolls, normalizes wheel units, and leaves pinch zoom alone', async ({ page }) => {
  const slider = page.getByRole('slider', { name: 'Stroke size' });
  async function wheel(options) {
    return page.locator('canvas').evaluate((canvas, options) => canvas.dispatchEvent(
      new WheelEvent('wheel', { bubbles: true, cancelable: true, ...options }),
    ), options);
  }
  for (let index = 0; index < 3; index += 1) {
    expect(await wheel({ deltaY: -10 })).toBe(false);
  }
  await expect(slider).toHaveValue('18');
  await wheel({ deltaY: -10 });
  await expect(slider).toHaveValue('19');
  await wheel({ deltaY: 2.5, deltaMode: 1 });
  await expect(slider).toHaveValue('18');
  await wheel({ deltaY: -1, deltaMode: 2 });
  expect(Number(await slider.inputValue())).toBeGreaterThan(18);
  await setSize(page, 18);
  expect(await wheel({ deltaY: -120, ctrlKey: true })).toBe(true);
  expect(await wheel({ deltaX: 120, deltaY: -10 })).toBe(true);
  await expect(slider).toHaveValue('18');
  await page.getByRole('button', { name: 'Marker opacity', exact: true }).click();
  await page.getByRole('slider', { name: 'Marker opacity', exact: true }).dispatchEvent('wheel', { deltaY: -120 });
  await expect(slider).toHaveValue('18');
});

test('draws fine crayon grain with sparse wax gaps and rough edges while keeping marker strokes solid', async ({ page }) => {
  await setSize(page, 48);
  await draw(page, [100, 100], [400, 100]);
  await page.getByRole('button', { name: 'Crayon', exact: true }).click();
  await setOpacity(page, 100);
  await expect(page.getByRole('button', { name: 'Marker', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await draw(page, [100, 200], [400, 200]);
  const edges = await page.locator('#drawing').evaluate(canvas => {
    const context = canvas.getContext('2d');
    return [100, 200].map(y => {
      const topEdges = [];
      let solidCore = true;
      let gaps = 0;
      let solidPixels = 0;
      let texturedPixels = 0;
      let totalAlpha = 0;
      let withinWidth = true;
      for (let x = 130; x < 370; x += 1) {
        const column = context.getImageData(x, y - 25, 1, 51).data;
        topEdges.push(Array.from({ length: 51 }, (_, index) => column[index * 4 + 3]).findIndex(alpha => alpha > 127));
        for (let offset = -10; offset <= 10; offset += 1) {
          const alpha = column[(offset + 25) * 4 + 3];
          if (alpha !== 255) solidCore = false;
          if (alpha === 0) gaps += 1;
          if (alpha === 255) solidPixels += 1;
          if (alpha > 0 && alpha < 245) texturedPixels += 1;
          totalAlpha += alpha;
        }
        if (column[3] !== 0 || column[50 * 4 + 3] !== 0) withinWidth = false;
      }
      return { topEdges, solidCore, gaps, solidPixels, texturedPixels, totalAlpha, withinWidth };
    });
  });
  expect(new Set(edges[0].topEdges).size).toBe(1);
  expect(new Set(edges[1].topEdges).size).toBeGreaterThanOrEqual(3);
  expect(Math.max(...edges[1].topEdges) - Math.min(...edges[1].topEdges)).toBeGreaterThanOrEqual(2);
  expect(edges[0].solidCore).toBe(true);
  expect(edges[1].gaps).toBeGreaterThan(0);
  expect(edges[1].gaps).toBeLessThan(240 * 21 * .03);
  expect(edges[1].solidPixels).toBeGreaterThan(240 * 21 * .45);
  expect(edges[1].texturedPixels).toBeGreaterThan(240 * 21 * .12);
  expect(edges[1].totalAlpha / (240 * 21 * 255)).toBeGreaterThan(.9);
  expect(edges.every(edge => edge.withinWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('crayon-edges.png') });
  await setSize(page, 8);
  await draw(page, [100, 280], [400, 280]);
  const fineStroke = await page.locator('#drawing').evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(130, 278, 240, 5).data;
    const alphas = Array.from(data).filter((_, index) => index % 4 === 3);
    return {
      solid: alphas.filter(alpha => alpha === 255).length,
      textured: alphas.filter(alpha => alpha < 245).length,
      coverage: alphas.reduce((sum, alpha) => sum + alpha, 0) / (alphas.length * 255),
    };
  });
  expect(fineStroke.solid).toBeGreaterThan(240 * 5 * .4);
  expect(fineStroke.textured).toBeGreaterThan(240 * 5 * .1);
  expect(fineStroke.coverage).toBeGreaterThan(.9);
  expect(await pixel(page, 200, 285)).toEqual([0, 0, 0, 0]);
});

test('crayon gaps reveal earlier colors on high-density screens without erasing them or painting white', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:5187/');
  await setOpacity(page, 100);
  await setSize(page, 48);
  await page.getByRole('button', { name: 'Red', exact: true }).click();
  await draw(page, [100, 140], [500, 140]);
  await page.getByRole('button', { name: 'Crayon', exact: true }).click();
  await setOpacity(page, 100);
  await setSize(page, 32);
  await page.getByRole('button', { name: 'Black', exact: true }).click();
  await draw(page, [100, 140], [500, 140]);
  const samples = await page.locator('#drawing').evaluate(canvas => {
    const ratio = canvas.width / canvas.getBoundingClientRect().width;
    const data = canvas.getContext('2d').getImageData(130 * ratio, 132 * ratio, 340 * ratio, 16 * ratio).data;
    let red = 0;
    let black = 0;
    let transparent = 0;
    for (let index = 0; index < data.length; index += 4) {
      if (data[index] === 213 && data[index + 1] === 43 && data[index + 2] === 53) red += 1;
      if (data[index] === 0 && data[index + 1] === 0 && data[index + 2] === 0) black += 1;
      if (data[index + 3] !== 255) transparent += 1;
    }
    return { red, black, transparent, pixels: data.length / 4 };
  });
  expect(samples.red).toBeGreaterThan(0);
  expect(samples.red).toBeLessThan(samples.pixels * .03);
  expect(samples.black).toBeGreaterThan(samples.pixels * .6);
  expect(samples.transparent).toBe(0);
  await context.close();
});

test('preserves crayon color, opacity, and exact texture through erasing, history, clearing, and resizing', async ({ page }) => {
  const crayon = page.getByRole('button', { name: 'Crayon', exact: true });
  await crayon.click();
  await page.getByRole('button', { name: 'Custom color', exact: true }).click();
  await page.getByRole('slider', { name: 'Hue', exact: true }).fill('240');
  await page.getByRole('slider', { name: 'Saturation', exact: true }).fill('100');
  await page.getByRole('slider', { name: 'Brightness', exact: true }).fill('100');
  await page.keyboard.press('Escape');
  await expect(crayon).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('.crayon').evaluate(svg => svg.style.getPropertyValue('--marker-color'))).toBe('#0000ff');
  await setSize(page, 32);
  await setOpacity(page, 50);
  const bounds = await page.locator('#drawing').boundingBox();
  await page.mouse.move(bounds.x + 100, bounds.y + 100);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 300, bounds.y + 100, { steps: 15 });
  await page.mouse.move(bounds.x + 100, bounds.y + 100, { steps: 15 });
  await page.mouse.up();
  const ink = await page.locator('#drawing').evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(140, 96, 20, 8).data;
    const samples = [];
    for (let index = 0; index < data.length; index += 4) samples.push(Array.from(data.slice(index, index + 4)));
    return samples;
  });
  expect(ink).toContainEqual([0, 0, 255, 128]);
  expect(ink.every(sample => sample[3] <= 128)).toBe(true);
  await draw(page, [350, 100], [350, 100]);
  const dotAlpha = await page.locator('#drawing').evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(346, 96, 8, 8).data;
    return Math.max(...Array.from(data).filter((_, index) => index % 4 === 3));
  });
  expect(dotAlpha).toBe(128);
  const original = await page.locator('#drawing').evaluate(canvas => canvas.toDataURL());
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const redo = page.getByRole('button', { name: 'Redo', exact: true });
  await undo.click();
  expect(await pixel(page, 350, 100)).toEqual([0, 0, 0, 0]);
  await redo.click();
  expect(await page.locator('#drawing').evaluate(canvas => canvas.toDataURL())).toBe(original);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await draw(page, [200, 80], [200, 120]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);
  await undo.click();
  expect(await page.locator('#drawing').evaluate(canvas => canvas.toDataURL())).toBe(original);
  await redo.click();
  const erased = await page.locator('#drawing').evaluate(canvas => canvas.toDataURL());
  await page.setViewportSize({ width: 800, height: 600 });
  await expect(page.locator('#drawing')).toHaveJSProperty('width', 588);
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(page.locator('#drawing')).toHaveJSProperty('width', 988);
  expect(await page.locator('#drawing').evaluate(canvas => canvas.toDataURL())).toBe(erased);
  await page.getByRole('button', { name: 'Erase drawing', exact: true }).click();
  expect(await pixel(page, 150, 100)).toEqual([0, 0, 0, 0]);
  await undo.click();
  expect(await page.locator('#drawing').evaluate(canvas => canvas.toDataURL())).toBe(erased);
});

test('undoes and redoes complete marker and eraser strokes in order', async ({ page }) => {
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const redo = page.getByRole('button', { name: 'Redo', exact: true });
  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();
  await draw(page, [100, 100], [300, 100]);
  await draw(page, [100, 180], [300, 180]);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await draw(page, [200, 80], [200, 120]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);

  await undo.click();
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 255]);
  await undo.click();
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 0]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 255]);
  await undo.click();
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);
  await expect(undo).toBeDisabled();

  await redo.click();
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 255]);
  await redo.click();
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 255]);
  await redo.click();
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 255]);
  await expect(redo).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Eraser', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('clears redo only when a new stroke begins after undo', async ({ page }) => {
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const redo = page.getByRole('button', { name: 'Redo', exact: true });
  await draw(page, [100, 100], [300, 100]);
  await undo.click();
  await setSize(page, 32);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await page.getByRole('button', { name: 'Marker', exact: true }).click();
  await expect(redo).toBeEnabled();
  await draw(page, [100, 180], [300, 180]);
  await expect(redo).toBeDisabled();
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 230]);
  await undo.click();
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 0]);
  await expect(undo).toBeDisabled();
});

test('erases the whole drawing as one undoable action and stays blank after resizing', async ({ page }) => {
  const clear = page.getByRole('button', { name: 'Erase drawing', exact: true });
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const redo = page.getByRole('button', { name: 'Redo', exact: true });
  await expect(clear).toBeDisabled();
  await setOpacity(page, 50);
  await page.getByRole('button', { name: 'Red', exact: true }).click();
  await draw(page, [100, 100], [300, 100]);
  await draw(page, [100, 180], [300, 180]);
  await undo.click();
  await expect(redo).toBeEnabled();
  const ink = await pixel(page, 150, 100);
  await clear.click();
  await expect(clear).toBeDisabled();
  await expect(redo).toBeDisabled();
  expect(await page.locator('canvas').evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    return data.some((value, index) => index % 4 === 3 && value !== 0);
  })).toBe(false);
  await undo.click();
  expect(await pixel(page, 150, 100)).toEqual(ink);
  expect(await pixel(page, 150, 180)).toEqual([0, 0, 0, 0]);
  await redo.click();
  const before = await page.locator('canvas').boundingBox();
  await page.setViewportSize({ width: 800, height: 600 });
  await expect(page.locator('canvas')).toHaveJSProperty('width', 588);
  const after = await page.locator('canvas').boundingBox();
  const x = 150 / before.width * after.width;
  const y = 100 / before.height * after.height;
  expect(await pixel(page, x, y)).toEqual([0, 0, 0, 0]);
  await undo.click();
  expect(await pixel(page, x, y)).toEqual(ink);
  await redo.click();
  await draw(page, [100, 180], [300, 180]);
  expect(await pixel(page, x, y)).toEqual([0, 0, 0, 0]);
  expect(await pixel(page, 150, 180)).toEqual(ink);
  await undo.click();
  expect(await pixel(page, 150, 180)).toEqual([0, 0, 0, 0]);
  await undo.click();
  expect(await pixel(page, x, y)).toEqual(ink);
  await expect(page.getByRole('button', { name: 'Red', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#marker-opacity')).toHaveValue('50');
});

test('preserves redo across resizing and supports history keyboard shortcuts', async ({ page }) => {
  const original = await page.locator('canvas').boundingBox();
  await draw(page, [100, 100], [300, 100]);
  await page.keyboard.press('Meta+z');
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);
  await page.setViewportSize({ width: 800, height: 600 });
  await expect(page.locator('canvas')).toHaveJSProperty('width', 588);
  const resized = await page.locator('canvas').boundingBox();
  const x = 200 / original.width * resized.width;
  const y = 100 / original.height * resized.height;
  await page.keyboard.press('Meta+Shift+z');
  expect(await pixel(page, x, y)).toEqual([0, 0, 0, 255]);
  await page.keyboard.press('Control+z');
  expect(await pixel(page, x, y)).toEqual([0, 0, 0, 0]);
  await page.keyboard.press('Control+y');
  expect(await pixel(page, x, y)).toEqual([0, 0, 0, 255]);

  await page.mouse.move(resized.x + 100, resized.y + 180);
  await page.mouse.down();
  await page.mouse.move(resized.x + 300, resized.y + 180);
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Erase drawing', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Download PNG', exact: true })).toBeDisabled();
  await page.keyboard.press('Meta+z');
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 255]);
  await page.mouse.up();
  await page.keyboard.press('Meta+z');
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 0]);
  expect(await pixel(page, x, y)).toEqual([0, 0, 0, 255]);
});

test('draws each preset color in palette order and shows one selected swatch', async ({ page }) => {
  const palette = page.getByRole('group', { name: 'Marker colors' });
  const colors = [
    ['Green', [7, 148, 71, 255]],
    ['Dark green', [18, 77, 54, 255]],
    ['Red', [213, 43, 53, 255]],
    ['Dark red', [133, 27, 45, 255]],
    ['Gold', [239, 187, 54, 255]],
    ['Brown', [128, 80, 54, 255]],
    ['Peach', [242, 189, 155, 255]],
    ['Light blue', [169, 216, 237, 255]],
    ['Black', [0, 0, 0, 255]],
    ['White', [255, 255, 255, 255]],
  ];
  await expect(palette.getByRole('button', { name: 'Black', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(palette.locator('[data-color]')).toHaveCount(colors.length);
  expect(await palette.getByRole('button').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label'))))
    .toEqual(['Custom color', ...colors.map(([name]) => name), 'Marker opacity']);
  for (const [index, [name, rgba]] of colors.entries()) {
    const swatch = palette.getByRole('button', { name, exact: true });
    if (name === 'Light blue') {
      await swatch.focus();
      await page.keyboard.press('Enter');
    } else {
      await swatch.click();
    }
    await expect(palette.locator('[aria-pressed="true"]')).toHaveCount(1);
    await expect(swatch).toHaveAttribute('aria-pressed', 'true');
    await expect(swatch).toHaveCSS('border-top-color', 'rgb(255, 255, 255)');
    await expect(swatch).toHaveCSS('outline-color', 'rgb(0, 0, 0)');
    const y = 50 + index * 55;
    await draw(page, [80, y], [200, y]);
    expect(await pixel(page, 140, y)).toEqual(rgba);
  }
});

test('preserves stroke colors through white paint, erasing, history, and resize', async ({ page }) => {
  const palette = page.getByRole('group', { name: 'Marker colors' });
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const redo = page.getByRole('button', { name: 'Redo', exact: true });
  const original = await page.locator('canvas').boundingBox();
  await palette.getByRole('button', { name: 'Green', exact: true }).click();
  await draw(page, [100, 100], [300, 100]);
  await palette.getByRole('button', { name: 'Red', exact: true }).click();
  await draw(page, [100, 180], [300, 180]);
  await palette.getByRole('button', { name: 'White', exact: true }).click();
  await draw(page, [200, 160], [200, 200]);
  expect(await pixel(page, 200, 180)).toEqual([255, 255, 255, 255]);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await draw(page, [200, 80], [200, 120]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);
  await undo.click();
  expect(await pixel(page, 200, 100)).toEqual([7, 148, 71, 255]);
  await undo.click();
  expect(await pixel(page, 200, 180)).toEqual([213, 43, 53, 255]);
  await palette.getByRole('button', { name: 'Light blue', exact: true }).click();
  await expect(redo).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Eraser', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.setViewportSize({ width: 800, height: 600 });
  await expect(page.locator('canvas')).toHaveJSProperty('width', 588);
  const resized = await page.locator('canvas').boundingBox();
  const x = 200 / original.width * resized.width;
  const greenY = 100 / original.height * resized.height;
  const redY = 180 / original.height * resized.height;
  expect(await pixel(page, x, greenY)).toEqual([7, 148, 71, 255]);
  expect(await pixel(page, x, redY)).toEqual([213, 43, 53, 255]);
  await redo.click();
  expect(await pixel(page, x, redY)).toEqual([255, 255, 255, 255]);
  await redo.click();
  expect(await pixel(page, x, greenY)).toEqual([0, 0, 0, 0]);
  await page.getByRole('button', { name: 'Marker', exact: true }).click();
  await draw(page, [80, 250], [250, 250]);
  expect(await pixel(page, 150, 250)).toEqual([169, 216, 237, 230]);
});

test('defaults to 90% opacity and matches marker alpha to the checkerboard preview', async ({ page }) => {
  await page.reload();
  await expect(page.locator('#marker-opacity')).toHaveValue('90');
  await expect(page.locator('.opacity-preview')).toHaveCSS('opacity', '0.9');
  await expect(page.getByRole('dialog', { name: 'Marker opacity' })).toBeHidden();
  await draw(page, [100, 100], [300, 100]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 230]);

  for (const [index, [opacity, alpha]] of [[5, 13], [50, 128], [100, 255]].entries()) {
    await setOpacity(page, opacity);
    await expect(page.locator('.opacity-preview')).toHaveCSS('opacity', String(opacity / 100));
    const y = 180 + index * 80;
    await draw(page, [100, y], [300, y]);
    expect(await pixel(page, 200, y)).toEqual([0, 0, 0, alpha]);
    expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 230]);
  }
});

test('resets crayon and marker opacity on tool switches without changing existing strokes', async ({ page }) => {
  const marker = page.getByRole('button', { name: 'Marker', exact: true });
  const crayon = page.getByRole('button', { name: 'Crayon', exact: true });
  const input = page.locator('#marker-opacity');
  await setOpacity(page, 50);
  await draw(page, [100, 100], [300, 100]);
  await crayon.click();
  await expect(input).toHaveValue('80');
  await expect(input).toHaveAttribute('aria-valuetext', '80% opaque');
  await expect(page.locator('#opacity-value')).toHaveText('80%');
  await expect(page.locator('.opacity-preview')).toHaveCSS('opacity', '0.8');
  await draw(page, [100, 180], [300, 180]);
  const alpha = await page.locator('#drawing').evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(130, 176, 140, 8).data;
    return Math.max(...Array.from(data).filter((_, index) => index % 4 === 3));
  });
  expect(alpha).toBe(204);
  await setOpacity(page, 35);
  await crayon.click();
  await expect(input).toHaveValue('35');
  await marker.click();
  await expect(input).toHaveValue('90');
  await expect(page.locator('.opacity-preview')).toHaveCSS('opacity', '0.9');
  await expect(page.locator('#opacity-value')).toHaveText('90%');
  await draw(page, [100, 260], [300, 260]);
  expect(await pixel(page, 200, 260)).toEqual([0, 0, 0, 230]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 128]);
  await setOpacity(page, 60);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await expect(input).toHaveValue('60');
  await crayon.click();
  await expect(input).toHaveValue('80');
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await marker.click();
  await expect(input).toHaveValue('90');
});

test('keeps each stroke opacity through history and resize while erasing fully', async ({ page }) => {
  const original = await page.locator('canvas').boundingBox();
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const redo = page.getByRole('button', { name: 'Redo', exact: true });
  await setOpacity(page, 50);
  await draw(page, [100, 100], [300, 100]);
  await setOpacity(page, 5);
  await draw(page, [100, 180], [300, 180]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 128]);
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 13]);
  await undo.click();
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 0]);
  await setOpacity(page, 100);
  await redo.click();
  expect(await pixel(page, 200, 180)).toEqual([0, 0, 0, 13]);

  await page.setViewportSize({ width: 800, height: 600 });
  await expect(page.locator('canvas')).toHaveJSProperty('width', 588);
  const resized = await page.locator('canvas').boundingBox();
  const x = 200 / original.width * resized.width;
  const firstY = 100 / original.height * resized.height;
  const secondY = 180 / original.height * resized.height;
  expect(await pixel(page, x, firstY)).toEqual([0, 0, 0, 128]);
  expect(await pixel(page, x, secondY)).toEqual([0, 0, 0, 13]);
  await setOpacity(page, 5);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await draw(page, [x, firstY - 20], [x, firstY + 20]);
  expect(await pixel(page, x, firstY)).toEqual([0, 0, 0, 0]);
  await undo.click();
  expect(await pixel(page, x, firstY)).toEqual([0, 0, 0, 128]);
  await redo.click();
  expect(await pixel(page, x, firstY)).toEqual([0, 0, 0, 0]);
});

test('opens a vertical opacity slider that stays on screen and dismisses cleanly', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Marker opacity', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Marker opacity', exact: true });
  const slider = page.getByRole('slider', { name: 'Marker opacity', exact: true });
  for (const viewport of [{ width: 1200, height: 800 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    const paper = await page.locator('.paper').boundingBox();
    await button.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await button.click();
    await expect(dialog).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(slider).toBeFocused();
    await expect(page.locator('.drawing-room')).toHaveJSProperty('scrollTop', 0);
    expect((await page.locator('.paper').boundingBox()).y).toBe(paper.y);
    const bounds = await dialog.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
    const track = await slider.boundingBox();
    expect(track.height).toBeGreaterThan(track.width);
    await page.keyboard.press('Home');
    await expect(slider).toHaveValue('5');
    await page.keyboard.press('End');
    await expect(slider).toHaveValue('100');
    await expect(page.locator('#opacity-value')).toHaveText('100%');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  }
  await button.click();
  await button.click();
  await expect(dialog).toBeHidden();
  await button.click();
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Black', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

test('draws custom HSB colors and keeps the marker, selection, and stroke history in sync', async ({ page }) => {
  const custom = page.getByRole('button', { name: 'Custom color', exact: true });
  const cases = [
    [0, 100, 100, '#ff0000'], [60, 100, 100, '#ffff00'],
    [120, 100, 100, '#00ff00'], [180, 100, 100, '#00ffff'],
    [240, 100, 100, '#0000ff'], [300, 100, 100, '#ff00ff'],
    [360, 100, 100, '#ff0000'], [30, 50, 80, '#cc9966'],
    [30, 0, 100, '#ffffff'], [30, 100, 0, '#000000'],
  ];
  for (const [index, [hue, saturation, brightness, color]] of cases.entries()) {
    await custom.click();
    await page.getByRole('slider', { name: 'Hue', exact: true }).fill(String(hue));
    await page.getByRole('slider', { name: 'Saturation', exact: true }).fill(String(saturation));
    await page.getByRole('slider', { name: 'Brightness', exact: true }).fill(String(brightness));
    await expect(custom).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.color-palette [aria-pressed="true"]')).toHaveCount(1);
    expect(await page.locator('.marker').evaluate(svg => svg.style.getPropertyValue('--marker-color'))).toBe(color);
    await page.keyboard.press('Escape');
    await draw(page, [80 + index * 75, 100], [80 + index * 75, 100]);
    const rgb = color.match(/[a-f\d]{2}/gi).map(channel => Number.parseInt(channel, 16));
    expect(await pixel(page, 80 + index * 75, 100)).toEqual([...rgb, 255]);
  }
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await pixel(page, 755, 100)).toEqual([0, 0, 0, 0]);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  expect(await pixel(page, 755, 100)).toEqual([0, 0, 0, 255]);
  await page.getByRole('button', { name: 'Red', exact: true }).click();
  await expect(custom).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Red', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('drags the full color wheel and clamps saturation outside its edge', async ({ page }) => {
  await page.getByRole('button', { name: 'Custom color', exact: true }).click();
  const wheel = await page.locator('#color-wheel').boundingBox();
  await page.mouse.move(wheel.x + wheel.width / 2, wheel.y + wheel.height / 2);
  await page.mouse.down();
  await page.mouse.move(wheel.x + wheel.width + 30, wheel.y + wheel.height / 2, { steps: 8 });
  await expect(page.getByRole('slider', { name: 'Hue', exact: true })).toHaveValue('0');
  await expect(page.getByRole('slider', { name: 'Saturation', exact: true })).toHaveValue('100');
  await expect(page.getByRole('slider', { name: 'Brightness', exact: true })).toHaveValue('100');
  await page.mouse.move(wheel.x - 30, wheel.y + wheel.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('slider', { name: 'Hue', exact: true })).toHaveValue('180');
  await expect(page.getByRole('slider', { name: 'Saturation', exact: true })).toHaveValue('100');
  expect(await page.locator('.marker').evaluate(svg => svg.style.getPropertyValue('--marker-color'))).toBe('#00ffff');
  await page.keyboard.press('Escape');
  await draw(page, [100, 100], [300, 100]);
  expect(await pixel(page, 150, 100)).toEqual([0, 255, 255, 255]);
});

test('keeps the custom color panel on screen and supports keyboard and popover dismissal', async ({ page }) => {
  const custom = page.getByRole('button', { name: 'Custom color', exact: true });
  const panel = page.getByRole('dialog', { name: 'Custom color', exact: true });
  await page.getByRole('button', { name: 'White', exact: true }).click();
  for (const viewport of [
    { width: 1200, height: 800 }, { width: 390, height: 844 },
    { width: 320, height: 568 }, { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await custom.click();
    await expect(panel).toBeVisible();
    await expect(custom).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('slider', { name: 'Brightness', exact: true })).toHaveValue('100');
    const bounds = await panel.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(12);
    expect(bounds.y).toBeGreaterThanOrEqual(12);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width - 12);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height - 12);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(custom).toHaveAttribute('aria-expanded', 'false');
  }
  await custom.click();
  const hue = page.getByRole('slider', { name: 'Hue', exact: true });
  await hue.focus();
  await page.keyboard.press('ArrowRight');
  await expect(hue).toHaveValue('1');
  await page.getByRole('button', { name: 'Marker opacity', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Marker opacity', exact: true })).toBeVisible();
  await custom.click();
  await expect(panel).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Marker opacity', exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Green', exact: true }).click();
  await expect(panel).toBeHidden();
});

test('downloads only the current page as an opaque PNG without changing the drawing', async ({ page }) => {
  async function downloadImage() {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download PNG', exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('baird-christmas-pictionary.png');
    const bytes = await readFile(await download.path());
    expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return {
        width: canvas.width,
        height: canvas.height,
        opaque: context.getImageData(0, 0, canvas.width, canvas.height).data
          .every((value, index) => index % 4 !== 3 || value === 255),
        pixels: [[0, 0], [canvas.width - 1, canvas.height - 1], [150, 100], [200, 100], [150, 180]]
          .map(([x, y]) => [...context.getImageData(x, y, 1, 1).data]),
      };
    }, bytes.toString('base64'));
  }
  await setOpacity(page, 50);
  await page.getByRole('button', { name: 'Red', exact: true }).click();
  await draw(page, [100, 100], [300, 100]);
  await page.getByRole('button', { name: 'Eraser', exact: true }).click();
  await draw(page, [200, 80], [200, 120]);
  await page.getByRole('button', { name: 'Marker', exact: true }).click();
  await draw(page, [100, 180], [300, 180]);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  const dimensions = await page.locator('#drawing').evaluate(canvas => ({ width: canvas.width, height: canvas.height }));
  const image = await downloadImage();
  expect(image).toMatchObject({ ...dimensions, opaque: true });
  expect(image.pixels).toEqual([
    [255, 255, 255, 255], [255, 255, 255, 255], [234, 149, 154, 255],
    [255, 255, 255, 255], [255, 255, 255, 255],
  ]);
  expect(await pixel(page, 150, 100)).toEqual([213, 44, 54, 128]);
  expect(await pixel(page, 200, 100)).toEqual([0, 0, 0, 0]);
  await expect(page.getByRole('button', { name: 'Redo', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Erase drawing', exact: true }).click();
  const blank = await downloadImage();
  expect(blank.opaque).toBe(true);
  expect(blank.pixels.every(pixel => pixel.every(channel => channel === 255))).toBe(true);
});

test('joins both paper curls without exposing the red background along the seam', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, deviceScaleFactor: 2 });
  await page.goto('/');
  const paper = await page.locator('.paper').boundingBox();
  for (const corner of [
    { x: paper.x, y: paper.y, reverse: false },
    { x: paper.x + paper.width - 28, y: paper.y + paper.height - 28, reverse: true },
  ]) {
    const screenshot = await page.screenshot({
      clip: { x: corner.x, y: corner.y, width: 28, height: 28 },
      scale: 'css',
    });
    const pixels = await page.evaluate(async ({ imageData, reverse }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${imageData}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 28;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return Array.from({ length: 22 }, (_, index) => {
        const x = index + 3;
        const y = 27 - x;
        return [...context.getImageData(reverse ? 27 - x : x, reverse ? 27 - y : y, 1, 1).data];
      });
    }, { imageData: screenshot.toString('base64'), reverse: corner.reverse });
    for (const [red, green, blue] of pixels) {
      expect(red - green).toBeLessThan(12);
      expect(red - blue).toBeLessThan(16);
    }
  }
  await page.close();
});

test('matches selection outlines to each tool tilt without moving the button layout', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const angles = { marker: -4, crayon: 3, pattern: -2, eraser: 0 };
  for (const viewport of [{ width: 1200, height: 800 }, { width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    for (const name of ['Marker', 'Crayon', 'Pattern brush', 'Eraser']) {
      const selected = page.getByRole('button', { name, exact: true });
      await selected.click();
      await expect(selected).toHaveClass(/is-selected/);
      const tools = await page.locator('.tool').evaluateAll(buttons => buttons.map(button => {
        const svg = button.querySelector('svg');
        const matrix = new DOMMatrixReadOnly(getComputedStyle(svg).transform);
        const artwork = svg.classList.contains('eraser') ? svg.querySelector('g[transform]') : svg;
        const artworkMatrix = artwork.getScreenCTM();
        const outline = getComputedStyle(button, '::before');
        const outlineMatrix = new DOMMatrixReadOnly(outline.transform);
        return {
          tool: button.dataset.tool,
          angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI,
          artworkAngle: Math.atan2(artworkMatrix.b, artworkMatrix.a) * 180 / Math.PI,
          selectionAngle: Math.atan2(outlineMatrix.b, outlineMatrix.a) * 180 / Math.PI,
          selectionColor: outline.borderTopColor,
          offsetY: matrix.f,
          buttonTransform: getComputedStyle(button).transform,
          selected: button.classList.contains('is-selected'),
        };
      }));
      for (const tool of tools) {
        expect(tool.angle).toBeCloseTo(angles[tool.tool]);
        expect(tool.selectionAngle).toBeCloseTo(tool.artworkAngle);
        if (tool.selected) expect(tool.selectionColor).not.toBe('rgba(0, 0, 0, 0)');
        expect(tool.offsetY).toBe(tool.selected ? -3 : 0);
        expect(tool.buttonTransform).toBe('none');
      }
    }
  }
});

test('recolors the rendered marker tip and bands without changing its white barrel', async ({ page }) => {
  let barrel;
  for (const name of ['Red', 'Green', 'White', 'Black']) {
    await page.getByRole('button', { name, exact: true }).click();
    const samples = await page.locator('.marker').evaluate(async (svg) => {
      const image = new Image();
      image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 80;
      canvas.height = 180;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, 80, 180);
      return [30, 98, 167, 130].map(y => [...context.getImageData(40, y, 1, 1).data]);
    });
    for (const [red, green, blue, alpha] of samples.slice(0, 3)) {
      expect(alpha).toBe(255);
      if (name === 'Red') {
        expect(red).toBeGreaterThan(green * 2);
        expect(red).toBeGreaterThan(blue * 2);
      } else if (name === 'Green') {
        expect(green).toBeGreaterThan(red * 2);
        expect(green).toBeGreaterThan(blue * 1.3);
      } else if (name === 'White') {
        expect(Math.min(red, green, blue)).toBeGreaterThan(180);
      } else {
        expect(Math.max(red, green, blue)).toBeLessThan(90);
      }
    }
    if (barrel) expect(samples[3]).toEqual(barrel);
    else barrel = samples[3];
  }
});
