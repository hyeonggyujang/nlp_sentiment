import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const directory = process.env.NODE_ENV === 'development'
  ? undefined : fileURLToPath(new URL('../client/', import.meta.url));
const server = createApp(directory).listen(port, '127.0.0.1', () => {
  console.log(`Household finance: http://127.0.0.1:${port}`);
});
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => server.close());
