import { Hono } from 'hono';
import type { Repository } from '@snh/domain';
import { DomainError } from '@snh/domain/errors';
import { auditEntry, canAdmin } from '@snh/domain/admin';
import {
  managedFeatureSchema,
  featureToggleSchema,
  type AdminActor,
  type FeatureAvailability,
} from '@snh/contracts/admin';
import { administerCanvas } from '@snh/domain/canvas';
import type { ApiEnv } from './security';
import type { CanvasLive } from './canvas';

// Each switch updates the feature's existing source of truth. In particular,
// canvas and relay keep their native settings, rather than a second master flag.
export function createFeatureControls(repo: Repository, live?: CanvasLive) {
  return new Hono<{
    Variables: ApiEnv['Variables'] & { admin: AdminActor };
  }>()
    .use('*', async (c, next) => {
      canAdmin(c.get('admin'), 'controls');
      await next();
    })
    .get('/', async (c) => {
      const [controls, canvas, relay] = await Promise.all([
        repo.admin.controls(),
        repo.canvas.read(),
        repo.relay.read(),
      ]);
      const { config } = controls;
      const features: FeatureAvailability = {
        borrow: config.modules.borrow.enabled,
        found: config.modules.found.enabled,
        patch: config.modules.patch.enabled,
        letter: config.modules.letter.enabled,
        journal: config.journalEnabled,
        registration: config.registrationEnabled,
        canvas: canvas.board.settings.enabled,
        relay: relay.settings.enabled,
      };
      return c.json(features);
    })
    .put('/:feature', async (c) => {
      const feature = managedFeatureSchema.parse(c.req.param('feature'));
      const { enabled, previous } = featureToggleSchema.parse(
        await c.req.json(),
      );
      const actor = c.get('admin');
      const check = (current: boolean) => {
        if (current !== previous)
          throw new DomainError('VERSION_CONFLICT', 409);
      };
      if (feature === 'canvas') {
        await repo.canvas.atomic(async (tx) => {
          check(tx.board.settings.enabled);
          await administerCanvas(tx, {
            action: 'settings',
            revision: tx.board.revision,
            settings: { ...tx.board.settings, enabled },
          });
        });
        live?.notify();
      } else if (feature === 'relay') {
        await repo.relay.atomic((state) => {
          check(state.settings.enabled);
          state.settings.enabled = enabled;
        });
      } else {
        const { version, config } = await repo.admin.controls();
        if (feature === 'journal' || feature === 'registration') {
          const key =
            feature === 'journal' ? 'journalEnabled' : 'registrationEnabled';
          check(config[key]);
          config[key] = enabled;
        } else {
          check(config.modules[feature].enabled);
          config.modules[feature].enabled = enabled;
          // Opening a feature also clears the legacy posting-only restriction.
          // The dashboard now has one availability switch for each feature.
          config.modules[feature].submissions = true;
        }
        await repo.admin.setControls(
          actor,
          version,
          config,
          `功能开放：${feature}`,
        );
        // setControls already records this change with its configuration version.
        return c.json({ enabled });
      }
      await repo.admin.audit(
        auditEntry(
          actor.username,
          'feature.toggle',
          'features',
          feature,
          { enabled: previous },
          { enabled },
        ),
      );
      return c.json({ enabled });
    });
}
