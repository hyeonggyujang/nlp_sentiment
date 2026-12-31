import { createMiddleware } from 'hono/factory';
import { db } from './db.ts';

type Claims = { sub: string; email?: string; name?: string };

export type AppEnv = {
    Bindings: { 
        event?: { 
            requestContext?: { 
                authorizer?: { 
                    jwt?: { 
                        claims?: Claims 
                    } 
                } 
            } 
        } 
    };
    Variables: { 
        sub: string; 
        claims?: Claims; 
        roasterId?: string 
    };
};

export const auth = createMiddleware<AppEnv>(async (c, next) => {
  const claims = c.env?.event?.requestContext?.authorizer?.jwt?.claims;
  const sub = claims?.sub ?? (process.env.DEV_AUTH === '1' ? c.req.header('x-dev-sub') : undefined);

  if (!sub) return c.json({ error: 'unauthorized' }, 401);

  const { rows } = await db.query('SELECT id FROM roasters WHERE google_sub = $1', [sub]);
  c.set('sub', sub); 
  c.set('claims', claims); 
  c.set('roasterId', rows[0]?.id);
  await next();
});