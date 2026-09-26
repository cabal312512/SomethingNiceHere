import { kinds } from './i18n';
import type { Kind } from '@snh/contracts';
type ModelContext = {
  registerTool: (
    tool: {
      name: string;
      description: string;
      inputSchema: object;
      annotations: object;
      execute: (input: unknown) => Promise<object>;
    },
    options: { signal: AbortSignal },
  ) => void | Promise<void>;
};
export function registerGardenTools(open: (kind: Kind) => void) {
  const context = (document as Document & { modelContext?: ModelContext })
    .modelContext;
  if (!context) return;
  const lifecycle = new AbortController();
  try {
    void Promise.resolve(
      context.registerTool(
        {
          name: 'open_garden_corner',
          description:
            'Open a corner in the visible garden. This only navigates; it never posts or submits content.',
          inputSchema: {
            type: 'object',
            properties: { corner: { type: 'string', enum: kinds } },
            required: ['corner'],
            additionalProperties: false,
          },
          annotations: { readOnlyHint: false, untrustedContentHint: false },
          async execute(input) {
            if (
              !input ||
              typeof input !== 'object' ||
              Object.keys(input).length !== 1 ||
              !('corner' in input) ||
              !kinds.includes(input.corner as Kind)
            )
              throw new Error('Invalid corner');
            open(input.corner as Kind);
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            );
            return { corner: input.corner, opened: true };
          },
        },
        { signal: lifecycle.signal },
      ),
    ).catch(() => {});
  } catch {
    /* Unsupported browser proposals must not affect the interface. */
  }
  return () => lifecycle.abort();
}
