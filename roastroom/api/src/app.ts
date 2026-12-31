import { Hono } from 'hono';
import { auth } from "./auth.ts";
import pg from 'pg';
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from './auth.ts';
import me from './routes/me.ts';

const app = new Hono<AppEnv>()

app.get("/", (c) => {
    return c.text("Hello From Roastroom!");
});

app.get("/health", (c) => {
    return c.json({ status: "ok" });
});

app.use("/api/*", auth);
app.route("/api/me", me);

app.onError((err, c) => {
    if (err instanceof pg.DatabaseError) {
        if (err.code === '23505') return c.json({ error: 'already exists' }, 409);
        if (err.code === '23514') return c.json({ error: 'invalid value' }, 400);
        if (err.code === '22P02') return c.json({ error: 'invalid input syntax' }, 400);
    }

    // 의도적으로 발생시킨 클라이언트 오류
    if (err instanceof HTTPException && err.status < 500) {
        return c.json({
            error: err.message || "request_error",
        }, err.status);
    }

    // 예상하지 못한 서버 오류
    console.error({
        method: c.req.method,
        path: c.req.path,
        name: err.name,
        stack: err.stack,
        timestamp: new Date().toISOString(),
    });

    return c.json({
        error: "internal_server_error",
    }, 500);
});

// 존재하지 않는 API 경로
app.notFound((c) => {
    return c.json({
        error: "not_found",
    }, 404);
});

export default app;