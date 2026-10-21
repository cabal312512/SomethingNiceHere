import { test, expect } from './fixtures';
import {
  materialAttributes,
  companionAttributes,
} from '../../packages/contracts/src/entity-attributes';

test('preview shares material durability, collision damage and mortal respawning mushroom', async ({
  page,
}) => {
  await page.goto('/?place=plaza');
  const report = await page.evaluate(
    async ({ modulePath, materials }) => {
      const { Game } = await import(modulePath);
      const canvas = document.createElement('canvas');
      canvas.style.cssText =
        'position:fixed;visibility:hidden;width:320px;height:190px';
      document.body.append(canvas);
      const g = new Game(canvas, { profile: 'entry' });
      g.pause('test');
      g.pauseReasons.clear();
      g.random = () => 0.1;
      try {
        for (let n = 0; n < 145; n++) g.step(1 / 120);
        const mushroom = [...g.entities.values()].find(
          (e) => e.actorKind === 'moss',
        );
        const stats = {
          hp: mushroom.maxHp,
          defense: g.vitality.defense(String(mushroom.id), g.time * 1000),
        };
        const materialHp = [...g.entities.values()]
          .filter((e) => !e.workshopActor && !e.bomb && e.gen === 0)
          .every(
            (e) =>
              e.maxHp === materials[e.material as keyof typeof materials].hp,
          );
        const hp = mushroom.hp;
        g.onImpact(mushroom.body, g.world.bounds[0], 1000, {
          x: mushroom.body.x,
          y: mushroom.body.y,
        });
        g.step(1 / 120);
        const impactLoss = hp - mushroom.hp;
        g.time += 0.3;
        g.damage(mushroom, 100000, mushroom.body, 'bomb');
        const dead = !g.entities.has(mushroom.id);
        for (let n = 0; n < 260; n++) g.step(1 / 120);
        const revived = [...g.entities.values()].filter(
          (e) => e.actorKind === 'moss',
        );
        for (let n = 0; n < 500; n++) g.step(1 / 120);
        return {
          stats,
          materialHp,
          impactLoss,
          dead,
          revived: revived.length,
          newId: revived[0]?.id !== mushroom.id,
          hp: revived[0]?.maxHp,
          duplicates: [...g.entities.values()].filter(
            (e) => e.actorKind === 'moss',
          ).length,
          budget: g.budget.fits({}),
        };
      } finally {
        g.dispose();
        canvas.remove();
      }
    },
    {
      modulePath: '/src/features/game/core/game.js',
      materials: materialAttributes,
    },
  );
  expect(report.stats).toEqual(companionAttributes.moss);
  expect(report.materialHp).toBe(true);
  expect(report.impactLoss).toBeGreaterThan(0);
  expect(report.impactLoss).toBeLessThanOrEqual(140);
  expect(report.dead).toBe(true);
  expect(report.revived).toBe(1);
  expect(report.newId).toBe(true);
  expect(report.hp).toBe(companionAttributes.moss.hp);
  expect(report.duplicates).toBe(1);
  expect(report.budget).toBe(true);
});
