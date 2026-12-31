import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { db } from "../db.ts";
import type { AppEnv } from "../auth.ts";
import { json, z } from 'zod';
import { json as jsonValidator } from '../validate.ts';

const me = new Hono<AppEnv>();
const isTimeZone = (tz: string) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } };

const Patch = z.object({
  name: z.string().trim().min(1).optional(),
  timezone: z.string().refine(tz => isTimeZone(tz), 'unknown timezone').optional(),
});

me.post("/", async (c) => {
    const claims = c.var.claims;
    const authData = (claims ?? (process.env.DEV_AUTH === '1' ? await c.req.json() : {})) as {
        email?: string;
        name?: string;
    };
    const { email, name } = authData;
    if (!email) throw new HTTPException(400, { message: 'email required' });

    await db.query(
    `INSERT INTO roasters (id, google_sub, email, name) VALUES ($1, $2, $3, $4)
     ON CONFLICT (google_sub) DO NOTHING`,
    [crypto.randomUUID(), c.var.sub, email, name || email],
  );
  const { rows } = await db.query('SELECT * FROM roasters WHERE google_sub = $1', [c.var.sub]);
  return c.json(rows[0], 201);
});

me.get("/", async (c) => {
    const id = c.var.roasterId;
    if (!id) throw new HTTPException(403, { message: 'signup required' });
    const { rows } = await db.query('SELECT * FROM roasters WHERE id = $1', [id]);
    if (rows.length === 0) throw new HTTPException(404, { message: 'Roaster not found' });
    return c.json(rows[0], 200);
});

me.patch('/', jsonValidator(Patch), async c => {
  if (!c.var.roasterId) throw new HTTPException(403, { message: 'signup required' });
  const { name, timezone } = c.req.valid('json');
  const { rows } = await db.query(
    `UPDATE roasters SET name = COALESCE($2, name), timezone = COALESCE($3, timezone)
     WHERE id = $1 RETURNING *`,
    [c.var.roasterId, name ?? null, timezone ?? null],
  );
  return c.json(rows[0], 200);
});

export default me;