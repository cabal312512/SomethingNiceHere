import { test, expect } from './fixtures';
import { seedPageEvent } from './scene-setup';

test('entry power controls reserve a left rail on desktop and remain together on the right on phones', async ({
  page,
}) => {
  for (const [width, height] of [
    [1536, 760],
    [3840, 2160],
    [390, 844],
    [320, 740],
  ]) {
    await page.setViewportSize({ width: width!, height: height! });
    await page.goto('/?place=plaza');
    const card = page.locator('.game-entry');
    await expect(
      card.getByRole('button', { name: '绽放', exact: true }),
    ).toBeEnabled();
    await card.scrollIntoViewIfNeeded();
    const stage = (await card.locator('.game-entry-stage').boundingBox())!;
    const controls = (await card.locator('.game-entry-powers').boundingBox())!;
    if (width! > 700) expect(controls.x + controls.width).toBeLessThan(stage.x);
    else expect(controls.x).toBeGreaterThan(stage.x + stage.width);
    const bounds = (await card.boundingBox())!;
    for (const button of await card.locator('button').all()) {
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(bounds.x);
      expect(box.y).toBeGreaterThanOrEqual(bounds.y);
      expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width);
      expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height);
    }
  }
});

test('entry powers glow while running, operate independently and cancel completely on reset', async ({
  page,
}) => {
  await page.goto('/?place=plaza');
  const card = page.locator('.game-entry');
  const bloom = card.getByRole('button', { name: '绽放', exact: true });
  const storm = card.getByRole('button', { name: '旋风', exact: true });
  await bloom.click();
  await expect(bloom).toBeDisabled();
  await expect(bloom).toHaveAttribute('aria-pressed', 'true');
  await expect(bloom).toHaveCSS('opacity', '1');
  await expect(storm).toBeEnabled();
  await storm.click();
  await expect(storm).toBeDisabled();
  await expect(storm).toHaveAttribute('aria-pressed', 'true');
  await expect(storm).toHaveCSS('opacity', '1');
  await card.locator('.game-entry-actions button').last().click();
  await expect(bloom).toBeEnabled();
  await expect(storm).toBeEnabled();
  await expect(bloom).toHaveAttribute('aria-pressed', 'false');
  await expect(storm).toHaveAttribute('aria-pressed', 'false');
  await storm.click();
  await expect(storm).toBeDisabled();
  await expect(storm).toBeEnabled();
});

test('large desktop mood artwork and its label fit their slot, and foreground companions also grow', async ({
  page,
}) => {
  await seedPageEvent(page, 'solo-visitor');
  let baseline = 0;
  for (const [width, height] of [
    [1536, 760],
    [2560, 1440],
    [3840, 2160],
  ]) {
    await page.setViewportSize({ width: width!, height: height! });
    await page.goto('/?place=journal');
    const companion = page.locator('.page-companion:visible').first();
    await expect(companion).toBeVisible();
    const actor = (await companion.boundingBox())!;
    if (width === 1536) baseline = actor.width;
    else {
      expect(actor.width).toBeGreaterThan(baseline * 1.5);
      const orb = (await page.locator('.j-orb').boundingBox())!;
      const face = (await page.locator('.j-orb > .j-mood-face').boundingBox())!;
      const label = (await page.locator('.j-mood-name').boundingBox())!;
      const picker = (await page.locator('.j-mood-picker').boundingBox())!;
      expect(face.y).toBeGreaterThanOrEqual(orb.y);
      expect(label.y).toBeGreaterThan(face.y + face.height);
      expect(label.y + label.height).toBeLessThanOrEqual(orb.y + orb.height);
      expect(picker.y).toBeGreaterThan(label.y + label.height);
    }
  }
});
