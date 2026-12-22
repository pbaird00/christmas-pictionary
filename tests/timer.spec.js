import { test, expect } from '@playwright/test';

test('counts elapsed seconds, pauses, resumes, and resets to Start with keyboard support', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const time = page.getByRole('timer', { name: 'Elapsed time' });
  const start = page.getByRole('button', { name: 'Start', exact: true });
  const stop = page.getByRole('button', { name: 'Stop timer', exact: true });
  await expect(time).toHaveText('0:00');
  await expect(start).toBeVisible();
  await expect(stop).toBeHidden();
  await start.focus();
  await page.keyboard.press('Enter');
  const pause = page.getByRole('button', { name: 'Pause timer', exact: true });
  await expect(pause).toBeFocused();
  await expect(start).toBeHidden();
  const pauseIcon = await pause.locator('path').getAttribute('d');
  await page.clock.fastForward(61250);
  await expect(time).toHaveText('1:01');
  await page.keyboard.press('Space');
  const resume = page.getByRole('button', { name: 'Resume timer', exact: true });
  await expect(resume).toBeFocused();
  expect(await resume.locator('path').getAttribute('d')).not.toBe(pauseIcon);
  await page.clock.fastForward(10000);
  await expect(time).toHaveText('1:01');
  await page.keyboard.press('Space');
  await expect(pause).toBeFocused();
  await expect(pause.locator('path')).toHaveAttribute('d', pauseIcon);
  await page.clock.fastForward(1000);
  await expect(time).toHaveText('1:02');
  await stop.click();
  await expect(time).toHaveText('0:00');
  await expect(start).toBeFocused();
  await expect(stop).toBeHidden();
  await page.clock.fastForward(5000);
  await expect(time).toHaveText('0:00');
  await start.click();
  await page.clock.fastForward(1500);
  await expect(time).toHaveText('0:01');
  await pause.click();
  await stop.click();
  await expect(time).toHaveText('0:00');
  await expect(start).toBeVisible();
});

test('lets you draw while timing and keeps timer controls separate from drawing history', async ({ page }) => {
  await page.goto('/');
  const canvas = page.locator('#drawing');
  const blank = await canvas.evaluate(canvas => canvas.toDataURL());
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds.x + 100, bounds.y + 100);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 300, bounds.y + 100, { steps: 20 });
  await page.mouse.up();
  const drawing = await canvas.evaluate(canvas => canvas.toDataURL());
  expect(drawing).not.toBe(blank);
  await page.getByRole('button', { name: 'Pause timer', exact: true }).click();
  await page.getByRole('button', { name: 'Resume timer', exact: true }).click();
  await page.getByRole('button', { name: 'Stop timer', exact: true }).click();
  expect(await canvas.evaluate(canvas => canvas.toDataURL())).toBe(drawing);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await canvas.evaluate(canvas => canvas.toDataURL())).toBe(blank);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  expect(await canvas.evaluate(canvas => canvas.toDataURL())).toBe(drawing);
});

test('keeps the timer clear of the title, word button, and paper in both timer states', async ({ page }) => {
  for (const viewport of [
    { width: 1200, height: 800 }, { width: 960, height: 800 }, { width: 841, height: 800 },
    { width: 761, height: 800 }, { width: 601, height: 800 },
    { width: 390, height: 844 }, { width: 320, height: 568 },
    { width: 844, height: 390 }, { width: 320, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    for (const running of [false, true]) {
      if (running) await page.getByRole('button', { name: 'Start', exact: true }).click();
      const timer = await page.getByRole('group', { name: 'Round timer' }).boundingBox();
      const time = await page.getByRole('timer', { name: 'Elapsed time' }).boundingBox();
      const controls = await page.locator(running ? '#timer-controls' : '#timer-start').boundingBox();
      expect(controls.x + controls.width).toBeLessThan(time.x);
      expect(timer.x).toBeGreaterThanOrEqual(0);
      expect(timer.y).toBeGreaterThanOrEqual(0);
      expect(timer.x + timer.width).toBeLessThanOrEqual(viewport.width);
      for (const target of await page.locator('.page-title span, .word-link, .paper').all()) {
        const bounds = await target.boundingBox();
        const overlapX = Math.min(timer.x + timer.width, bounds.x + bounds.width) - Math.max(timer.x, bounds.x);
        const overlapY = Math.min(timer.y + timer.height, bounds.y + bounds.height) - Math.max(timer.y, bounds.y);
        expect(overlapX <= 0 || overlapY <= 0).toBe(true);
      }
      if (running) {
        for (const button of await page.locator('.timer-button').all()) {
          const bounds = await button.boundingBox();
          expect(bounds.width).toBe(bounds.height);
          await expect(button).toHaveCSS('border-radius', '50%');
        }
      }
    }
  }
});

test('does not add the drawing timer to the private word picker', async ({ page }) => {
  await page.goto('/words.html');
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Spin', exact: true })).toBeVisible();
});
