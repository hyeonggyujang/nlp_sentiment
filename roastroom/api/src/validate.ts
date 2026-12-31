import { zValidator } from '@hono/zod-validator';
import type { ZodType } from 'zod';

export const json = <T extends ZodType>(schema: T) =>
  zValidator('json', schema, (r, c) => {
    if (!r.success) return c.json({ error: 'invalid input', issues: r.error.issues }, 400);
  });