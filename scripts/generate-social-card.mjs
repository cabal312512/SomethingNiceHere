import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// Capture the real entrance typography and background, without editing the site.
// Run against a fresh local preview, or pass the published URL as the argument.
const url = process.argv[2] ?? 'http://127.0.0.1:4321/';
const output = fileURLToPath(
  new URL('../apps/web/public/images/social-preview-v1.png', import.meta.url),
);
const browser = await chromium.launch(
  process.env.BROWSER_EXECUTABLE_PATH
    ? { executablePath: process.env.BROWSER_EXECUTABLE_PATH }
    : { channel: 'chrome' },
);
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.locator('.entrance h1 .title-line').last().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content: `
      body * { visibility: hidden !important; }
      .world-background, .world-background *,
      .entrance h1, .entrance h1 * { visibility: visible !important; }
      .entrance h1 .sr-only { visibility: hidden !important; }
    `,
  });
  await page.screenshot({ path: output, animations: 'disabled' });
  console.info(`Captured 1200x630 entrance preview: ${output}`);
} finally {
  await browser.close();
}
