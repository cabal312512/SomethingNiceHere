import { companionAttributes } from '../../packages/contracts/src/entity-attributes';
import { test, expect } from './fixtures';
import { registerJournalAccount } from './register-helper';
import {
  emptyHabitat,
  companionCatalog,
  type CompanionKind,
} from '../../packages/contracts/src/companions';
const day = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test('a sealed capsule appears before the delayed draw response and one request saves state and draws', async ({
  page,
}) => {
  await page.goto('/?place=journal');
  await registerJournalAccount(page);
  await page.reload();
  await expect(page.locator('.habitat-crank')).toBeEnabled();
  let release = () => {},
    drawRequests = 0,
    syncBeforeDraw = 0;
  const confirmed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/journal/habitat/*', async (route) => {
    const request = route.request();
    if (request.method() === 'POST') {
      const data = request.postDataJSON();
      if (data.action === 'draw') {
        drawRequests++;
        expect(data.state).toBeTruthy();
        const response = await route.fetch();
        await confirmed;
        await route.fulfill({ response });
        return;
      }
      if (data.action === 'sync' && !drawRequests) syncBeforeDraw++;
    }
    await route.continue();
  });
  try {
    await page.locator('.habitat-crank').click({ force: true });
    await expect(page.locator('.entity-capsule')).toHaveCount(1);
    await expect(page.locator('.entity-companion')).toHaveCount(0);
    await page.waitForTimeout(1700);
    await expect(page.locator('.entity-capsule')).toHaveCount(1);
    await expect(page.locator('.entity-companion')).toHaveCount(0);
    expect(drawRequests).toBe(1);
    expect(syncBeforeDraw).toBe(0);
    release();
    await expect(page.locator('.entity-companion')).toHaveCount(1);
    await expect(page.locator('.entity-capsule')).toHaveCount(0);
  } finally {
    release();
  }
});

test('the single homepage return button sits inside the top-left small-feature card', async ({
  page,
}) => {
  await page.goto('/?place=garden');
  const button = page.locator('.small-return');
  await expect(button).toHaveCount(1);
  await expect(page.locator('.corner-borrow .small-return')).toBeVisible();
  const b = (await button.boundingBox())!,
    c = (await page.locator('.corner-borrow').boundingBox())!;
  expect(b.x - c.x).toBeGreaterThan(8);
  expect(b.x - c.x).toBeLessThan(25);
  expect(b.y - c.y).toBeGreaterThan(6);
  expect(b.y - c.y).toBeLessThan(25);
  await button.click();
  await expect(page.locator('.plaza-core')).toBeVisible();
});

test('five distinct daily companions survive reload and reset to an empty restored scene without a dialog', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto('/?place=journal');
  await registerJournalAccount(page);
  await page.reload();
  const crank = page.locator('.habitat-crank');
  await expect(crank).toBeEnabled();
  await expect(
    page.getByText('从自己保存过的记录中随机抽取', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '抽一份', exact: true }),
  ).toHaveCount(0);
  for (let n = 1; n <= 5; n++) {
    await expect(crank).toBeEnabled();
    // The suspended physics body keeps moving slightly; do not wait for a
    // stationary button when testing the pointer interaction.
    await crank.click({ force: true });
    await expect(page.locator('.entity-companion')).toHaveCount(n);
    await expect(page.locator('.entity-capsule')).toHaveCount(0);
  }
  await expect(crank).toBeDisabled();
  expect(
    new Set(
      await page
        .locator('.entity-companion')
        .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-kind'))),
    ).size,
  ).toBe(5);
  const ids = await page
    .locator('.entity-companion')
    .evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute('data-habitat-entity')).sort(),
    );
  await page.reload();
  await expect(page.locator('.entity-companion')).toHaveCount(5);
  expect(
    await page
      .locator('.entity-companion')
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getAttribute('data-habitat-entity')).sort(),
      ),
  ).toEqual(ids);
  const first = page.locator('.entity-companion').first();
  await first.focus();
  await first.press('Enter');
  await expect(first.locator('.companion-art')).toHaveAttribute(
    'data-expression',
    /happy|content|excited|yawning|determined|wink|shy|twinkle|glowing/,
  );
  page.on('dialog', () => {
    throw new Error('Reset must not open a confirmation');
  });
  await page.getByRole('button', { name: '全部重置', exact: true }).click();
  await expect(page.locator('.entity-companion')).toHaveCount(0);
  await expect(page.locator('.entity-capsule')).toHaveCount(0);
  await expect(page.locator('.j-habitat')).not.toHaveClass(/is-hatching/);
  await expect(page.locator('.habitat-bowl-ball')).toHaveCount(5);
  await expect(page.locator('.entity-object')).toHaveCount(3);
  await expect(crank).toBeEnabled();
  await page.reload();
  await expect(page.locator('.entity-companion')).toHaveCount(0);
  await expect(crank).toBeEnabled();
  await page.screenshot({ path: '.cache/previews/habitat-account-five.png' });
});

test('a held machine can shatter and open every remaining capsule without duplicates; reset restores everything without drawing', async ({
  page,
}) => {
  const state = emptyHabitat();
  state.machine!.hp = 18;
  state.draws = 1;
  state.members = [
    {
      id: crypto.randomUUID(),
      kind: 'pudding',
      hp: companionCatalog.pudding.hp,
      x: 600,
      y: 850,
      angle: 0,
    },
  ];
  await page.addInitScript(
    ({ state, day }) => {
      const key = `snh-habitat-preview:${day}`;
      if (!sessionStorage.getItem(key))
        sessionStorage.setItem(
          key,
          JSON.stringify({
            id: crypto.randomUUID(),
            accountId: crypto.randomUUID(),
            day,
            state,
            version: 0,
            updatedAt: Date.now(),
          }),
        );
    },
    { state, day: day() },
  );
  await page.goto('/?place=journal');
  await expect(page.locator('.entity-companion')).toHaveCount(1);
  await expect(page.locator('.habitat-rope-cord')).toHaveAttribute('d', /^M/);
  const box = (await page.locator('.entity-machine').boundingBox())!,
    area = (await page.locator('.habitat-stage').boundingBox())!;
  // Grab the glass, away from the crank's separate pointer target.
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.28);
  await page.mouse.down();
  await expect(page.locator('.entity-machine')).toHaveClass(/is-held/);
  await page.mouse.move(
    area.x + area.width * 0.45,
    area.y + area.height * 0.6,
    { steps: 3 },
  );
  await page.mouse.move(area.x + area.width + 70, area.y + area.height * 0.6, {
    steps: 2,
  });
  await expect(page.locator('.entity-machine')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator('.entity-companion')).toHaveCount(5);
  expect(
    new Set(
      await page
        .locator('.entity-companion')
        .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-kind'))),
    ).size,
  ).toBe(5);
  await expect(page.locator('.entity-object[data-kind="piece"]')).toHaveCount(
    8,
  );
  await page.getByRole('button', { name: '全部重置', exact: true }).click();
  await expect(page.locator('.entity-machine')).toHaveCount(1);
  await expect(page.locator('.entity-companion')).toHaveCount(0);
  await expect(page.locator('.entity-object[data-kind="piece"]')).toHaveCount(
    0,
  );
  await expect(page.locator('.habitat-bowl-ball')).toHaveCount(5);
  await page.screenshot({ path: '.cache/previews/habitat-rope-reset.png' });
});

for (const batch of [
  ['sprout', 'pebble', 'tide', 'pudding', 'plum'],
  ['ember', 'cloud', 'moss', 'comet', 'lantern'],
] as CompanionKind[][]) {
  test(`reusable companions render and animate: ${batch.join(', ')}`, async ({
    page,
  }) => {
    const state = emptyHabitat();
    state.draws = 5;
    state.members = batch.map((kind, i) => ({
      id: crypto.randomUUID(),
      kind,
      hp: companionCatalog[kind].hp,
      x: 360 + i * 95,
      y: 800,
      angle: 0,
    }));
    await page.addInitScript(
      ({ state, day }) => {
        sessionStorage.setItem(
          `snh-habitat-preview:${day}`,
          JSON.stringify({
            id: crypto.randomUUID(),
            accountId: crypto.randomUUID(),
            day,
            state,
            version: 0,
            updatedAt: Date.now(),
          }),
        );
      },
      { state, day: day() },
    );
    await page.goto('/?place=journal');
    await expect(page.locator('.entity-companion')).toHaveCount(5);
    for (const kind of batch) {
      await expect(
        page.locator(`.entity-companion[data-kind="${kind}"] .companion-art`),
      ).toBeVisible();
      const expression = {
        sprout: 'happy',
        pudding: 'content',
        ember: 'excited',
        cloud: 'yawning',
        pebble: 'determined',
        tide: 'wink',
        moss: 'content',
        plum: 'shy',
        comet: 'twinkle',
        lantern: 'glowing',
        calculator: 'unimpressed',
      }[kind];
      await page
        .locator('.habitat-roster')
        .getByRole('button', { name: companionCatalog[kind].name, exact: true })
        .click();
      await expect(
        page.locator(`.entity-companion[data-kind="${kind}"] .companion-art`),
      ).toHaveAttribute('data-expression', expression);
      if (kind !== 'sprout')
        await expect(
          page.locator(
            `.entity-companion[data-kind="${kind}"] .companion-body`,
          ),
        ).toHaveCSS('animation-name', /^companion-/);
    }
    if (batch.includes('sprout')) {
      const rare = page.locator('.entity-companion[data-kind="sprout"]');
      await rare.focus();
      await rare.press('Enter');
      await expect(page.locator('.habitat-rarity')).toHaveCount(0);
      await expect(rare).toHaveAttribute(
        'data-health',
        String(companionAttributes.sprout.hp),
      );
      await expect(page.locator('.habitat-profile')).toContainText('小叶');
    }
    await page
      .locator('.j-habitat')
      .screenshot({ path: `.cache/previews/habitat-species-${batch[0]}.png` });
  });
}

for (const size of [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
])
  test(`companion card has a usable crank and scenery at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto('/?place=journal');
    await page.locator('.j-habitat').scrollIntoViewIfNeeded();
    await expect(page.locator('.habitat-crank')).toBeEnabled();
    await expect(page.locator('.entity-object')).toHaveCount(3);
    const health = await page
      .locator('.entity-object')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-health')));
    await page.waitForTimeout(600);
    if (size.width <= 700) {
      const area = (await page.locator('.habitat-stage').boundingBox())!,
        machine = (await page.locator('.entity-machine').boundingBox())!,
        paper = (await page.locator('.habitat-profile').boundingBox())!;
      expect(area.height).toBeGreaterThanOrEqual(325);
      expect(area.y + area.height - machine.y - machine.height).toBeGreaterThan(
        100,
      );
      expect(area.y + area.height - paper.y - paper.height).toBeGreaterThan(
        100,
      );
    }
    expect(
      await page
        .locator('.entity-object')
        .evaluateAll((nodes) =>
          nodes.map((n) => n.getAttribute('data-health')),
        ),
    ).toEqual(health);
    await page.locator('.habitat-crank').click({ force: true });
    await expect(page.locator('.entity-companion')).toHaveCount(1);
    await page.screenshot({
      path: `.cache/previews/habitat-layout-${size.width}.png`,
    });
  });

test('the water drop changes blue-green color on a tap, flashes on a held impact and stays above its particles', async ({
  page,
}) => {
  const state = emptyHabitat();
  state.draws = 1;
  state.members = [
    {
      id: crypto.randomUUID(),
      kind: 'sprout',
      hp: companionCatalog.sprout.hp,
      x: 620,
      y: 800,
      angle: 0,
    },
  ];
  await page.addInitScript(
    ({ state, day }) => {
      sessionStorage.setItem(
        `snh-habitat-preview:${day}`,
        JSON.stringify({
          id: crypto.randomUUID(),
          accountId: crypto.randomUUID(),
          day,
          state,
          version: 0,
          updatedAt: Date.now(),
        }),
      );
    },
    { state, day: day() },
  );
  await page.goto('/?place=journal');
  const rare = page.locator('.entity-companion[data-kind="sprout"]'),
    art = rare.locator('.companion-art');
  await expect(rare).toBeVisible();
  const color = await art.evaluate((el) =>
    (el as SVGElement).style.getPropertyValue('--sprout-main'),
  );
  await rare.click({ force: true });
  await expect
    .poll(() =>
      art.evaluate((el) =>
        (el as SVGElement).style.getPropertyValue('--sprout-main'),
      ),
    )
    .not.toBe(color);
  expect(
    await rare.evaluate((el) => Number(getComputedStyle(el).zIndex)),
  ).toBeGreaterThan(
    await page
      .locator('.habitat-effects')
      .evaluate((el) => Number(getComputedStyle(el).zIndex)),
  );
  await rare.evaluate((el) => {
    el.setAttribute('data-flash-observed', 'false');
    new MutationObserver(() => {
      if (el.classList.contains('is-hit'))
        el.setAttribute('data-flash-observed', 'true');
    }).observe(el, { attributes: true, attributeFilter: ['class'] });
  });
  const box = (await rare.boundingBox())!,
    stage = (await page.locator('.habitat-stage').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    stage.x + stage.width * 0.3,
    stage.y + stage.height * 0.55,
  );
  await page.mouse.move(
    stage.x + stage.width + 70,
    stage.y + stage.height * 0.55,
  );
  await expect(rare).toHaveAttribute('data-flash-observed', 'true');
  await page.mouse.up();
  await expect(rare).not.toHaveClass(/is-hit/);
  await expect(rare).toHaveAttribute(
    'data-health',
    String(companionAttributes.sprout.hp),
  );
});

test('the cord stays attached to the machine eyelet while dragging and swinging', async ({
  page,
}) => {
  await page.goto('/?place=journal');
  const machine = page.locator('.entity-machine');
  await expect(machine).toBeVisible();
  const box = (await machine.boundingBox())!,
    area = (await page.locator('.habitat-stage').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.35);
  await page.mouse.down();
  await page.mouse.move(
    area.x + area.width * 0.5,
    area.y + area.height * 0.45,
    { steps: 8 },
  );
  await page.mouse.up();
  const error = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let count = 0,
          maximum = 0;
        const measure = () => {
          const eyelet = document.querySelector<SVGEllipseElement>(
              '.habitat-machine-eyelet',
            )!,
            knot =
              document.querySelector<SVGCircleElement>('.habitat-rope-knot')!,
            a = new DOMPoint(
              eyelet.cx.baseVal.value,
              eyelet.cy.baseVal.value,
            ).matrixTransform(eyelet.getScreenCTM()!),
            b = new DOMPoint(
              knot.cx.baseVal.value,
              knot.cy.baseVal.value,
            ).matrixTransform(knot.getScreenCTM()!);
          maximum = Math.max(maximum, Math.hypot(a.x - b.x, a.y - b.y));
          if (++count === 14) resolve(maximum);
          else requestAnimationFrame(measure);
        };
        requestAnimationFrame(measure);
      }),
  );
  expect(error).toBeLessThan(1);
});
