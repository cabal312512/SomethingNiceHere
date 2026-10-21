import { test, expect } from './fixtures';
import { captchaAnswer } from './captcha-helper';

test('admin CAPTCHA refreshes after a wrong answer and stays usable on desktop and phone', async ({
  page,
}) => {
  test.skip(
    !process.env.TEST_ADMIN_USERNAME || !process.env.TEST_ADMIN_PASSWORD,
    'Dedicated test credentials required.',
  );
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/admin/');
  const image = page.locator('.admin-captcha-image img');
  await expect(image).toBeVisible();
  await page
    .getByLabel('用户名', { exact: true })
    .fill(process.env.TEST_ADMIN_USERNAME!);
  await page
    .getByLabel('密码', { exact: true })
    .fill(process.env.TEST_ADMIN_PASSWORD!);
  const answer = page.getByRole('textbox', { name: '输入图片中的字母和数字' });
  const oldImage = await image.getAttribute('src');
  await answer.fill('WRONG');
  await page.getByRole('button', { name: '进入管理台' }).click();
  await expect(
    page.getByText('验证码不正确或已失效，请输入新的验证码。'),
  ).toBeVisible();
  await expect(answer).toHaveValue('');
  await expect(image).not.toHaveAttribute('src', oldImage!);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(answer).toBeVisible();
    await expect(image).toBeVisible();
    await page.screenshot({
      path: `.cache/previews/admin-login-captcha-${width}.png`,
    });
  }
  const fresh = page.waitForResponse((r) =>
    r.url().endsWith('/api/admin/captcha'),
  );
  await page.getByRole('button', { name: '换一张验证码' }).click();
  const proof = await (await fresh).json();
  await answer.fill((await captchaAnswer(proof.challenge)).toLowerCase());
  await page.getByRole('button', { name: '进入管理台' }).click();
  await expect(
    page.getByRole('heading', { name: '概览', exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
