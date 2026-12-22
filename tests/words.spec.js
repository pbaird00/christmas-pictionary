import { test, expect } from '@playwright/test';
import { christmasWords } from '../src/christmas-words.js';

test('opens a private word page in a new tab without changing or revealing words on the drawing page', async ({ page }) => {
  await page.goto('/');
  const canvas = page.locator('#drawing');
  const bounds = await canvas.boundingBox();
  await page.mouse.click(bounds.x + 100, bounds.y + 100);
  const drawing = await canvas.evaluate(canvas => canvas.toDataURL());
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Pick a word' }).click();
  const popup = await popupPromise;
  await popup.emulateMedia({ reducedMotion: 'reduce' });
  await expect(popup).toHaveURL(/\/words\.html$/);
  await expect(popup.getByRole('heading', { name: 'BAIRD Christmas Pictionary' })).toBeVisible();
  expect(await popup.evaluate(() => window.opener)).toBeNull();
  await popup.getByRole('button', { name: 'Spin', exact: true }).click();
  const word = await popup.locator('.word-reel-item').nth(1).textContent();
  expect(christmasWords).toContain(word);
  expect(await canvas.evaluate(canvas => canvas.toDataURL())).toBe(drawing);
  await expect(page.getByText(word, { exact: true })).toHaveCount(0);
  await popup.close();
});

test('spins one reel quickly, slows down, and centers the announced Christmas word', async ({ page }) => {
  await page.goto('/words.html');
  const button = page.getByRole('button', { name: 'Spin', exact: true });
  await button.click();
  await expect(button).toBeDisabled();
  const samples = await page.evaluate(async () => {
    const reel = document.querySelector('#word-reel');
    const button = document.querySelector('#spin');
    const start = performance.now();
    const samples = [];
    await new Promise(resolve => {
      function frame(now) {
        samples.push({ time: now - start, y: new DOMMatrixReadOnly(getComputedStyle(reel).transform).f });
        if (button.disabled) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
    return samples;
  });
  function speed(from, to) {
    const range = samples.filter(sample => sample.time >= from && sample.time <= to);
    expect(range.length).toBeGreaterThan(2);
    return Math.abs((range.at(-1).y - range[0].y) / (range.at(-1).time - range[0].time));
  }
  expect(speed(100, 500)).toBeGreaterThan(speed(2500, 2900) * 3);
  await expect(button).toBeEnabled();
  const item = page.locator('.word-reel-item').nth(1);
  const word = await item.textContent();
  expect(christmasWords).toContain(word);
  await expect(page.getByRole('status')).toHaveText(`Your word is ${word}.`);
  const windowBounds = await page.locator('.word-window').boundingBox();
  const wordBounds = await item.boundingBox();
  expect(wordBounds.y + wordBounds.height / 2).toBeCloseTo(windowBounds.y + windowBounds.height / 2);
  await expect(page.locator('.word-reel-item')).toHaveCount(3);
});

test('keeps the selected word centered when a phone rotates during a spin', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/words.html');
  const button = page.getByRole('button', { name: 'Spin', exact: true });
  await button.click();
  await expect.poll(() => page.locator('#word-reel').evaluate(reel => reel.getAnimations()[0]?.currentTime ?? 0))
    .toBeGreaterThan(200);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(button).toBeEnabled({ timeout: 6000 });
  const item = page.locator('.word-reel-item').nth(1);
  const word = await item.textContent();
  expect(christmasWords).toContain(word);
  await expect(page.getByRole('status')).toHaveText(`Your word is ${word}.`);
  const windowBounds = await page.locator('.word-window').boundingBox();
  const wordBounds = await item.boundingBox();
  expect(wordBounds.y + wordBounds.height / 2).toBeCloseTo(windowBounds.y + windowBounds.height / 2);
});

test('supports keyboard spins and reduced motion without repeating the previous word', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/words.html');
  const button = page.getByRole('button', { name: 'Spin', exact: true });
  await button.focus();
  let previous = null;
  for (let index = 0; index < 8; index += 1) {
    await page.keyboard.press(index % 2 ? 'Space' : 'Enter');
    await expect(button).toBeEnabled();
    const word = await page.locator('.word-reel-item').nth(1).textContent();
    expect(christmasWords).toContain(word);
    expect(word).not.toBe(previous);
    expect(await page.locator('#word-reel').evaluate(reel => reel.getAnimations().length)).toBe(0);
    await expect(page.getByRole('status')).toHaveText(`Your word is ${word}.`);
    previous = word;
  }
});

test('keeps the picker and drawing-page link clear of the title on phones and short screens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const viewport of [
    { width: 1200, height: 800 }, { width: 761, height: 800 }, { width: 601, height: 800 },
    { width: 390, height: 844 }, { width: 320, height: 568 },
    { width: 844, height: 390 }, { width: 320, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const link = await page.getByRole('link', { name: 'Pick a word' }).boundingBox();
    expect(link.x + link.width).toBeLessThanOrEqual(viewport.width);
    for (const text of await page.locator('.page-title span').all()) {
      const bounds = await text.boundingBox();
      const overlapX = Math.min(link.x + link.width, bounds.x + bounds.width) - Math.max(link.x, bounds.x);
      const overlapY = Math.min(link.y + link.height, bounds.y + bounds.height) - Math.max(link.y, bounds.y);
      expect(overlapX <= 0 || overlapY <= 0).toBe(true);
    }
    await page.goto('/words.html');
    await page.getByRole('button', { name: 'Spin', exact: true }).click();
    await page.evaluate(() => document.fonts.ready);
    const title = await page.locator('.page-title').boundingBox();
    const picker = await page.locator('.word-picker').boundingBox();
    expect(picker.y - title.y - title.height).toBeGreaterThanOrEqual(12);
    for (const selector of ['.word-picker', '.word-window', '#spin']) {
      const bounds = await page.locator(selector).boundingBox();
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
    }
  }
});

test('can select the end of the full CSV list without animating hundreds of rows', async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => .999999; });
  await page.goto('/words.html');
  const button = page.getByRole('button', { name: 'Spin', exact: true });
  await button.click();
  await expect(button).toBeDisabled();
  expect(await page.locator('.word-reel-item').count()).toBeLessThanOrEqual(44);
  expect(await page.locator('.word-reel-item').count()).toBeLessThan(christmasWords.length);
  await expect(button).toBeEnabled({ timeout: 6000 });
  await expect(page.locator('.word-reel-item').nth(1)).toHaveText(christmasWords.at(-1));
});

test('shows long CSV titles without clipping on phones and short screens', async ({ page }) => {
  const longest = christmasWords.reduce((longest, word) => word.length > longest.length ? word : longest, '');
  await page.addInitScript(({ index, count }) => {
    Math.random = () => (index + .5) / count;
  }, { index: christmasWords.indexOf(longest), count: christmasWords.length });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const viewport of [
    { width: 1200, height: 800 }, { width: 390, height: 844 },
    { width: 320, height: 568 }, { width: 320, height: 390 }, { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/words.html');
    await page.getByRole('button', { name: 'Spin', exact: true }).click();
    const item = page.locator('.word-reel-item').nth(1);
    await expect(item).toHaveText(longest);
    const fits = await item.evaluate(item => {
      const bounds = item.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(item);
      const text = range.getBoundingClientRect();
      return text.left >= bounds.left && text.right <= bounds.right
        && text.top >= bounds.top && text.bottom <= bounds.bottom;
    });
    expect(fits).toBe(true);
    await expect(page.getByRole('status')).toHaveText(`Your word is ${longest}.`);
  }
});
