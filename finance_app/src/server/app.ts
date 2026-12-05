import express from 'express';
import path from 'node:path';
import type { HealthResponse } from '../shared/contracts.js';

export function createApp(clientDirectory?: string) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/health', (_req, res) => {
    const result: HealthResponse = {status: 'ok', service: 'household-finance', database: 'not-configured'};
    res.json(result);
  });
  app.use('/api', (_req, res) => { res.status(404).json({error: 'NOT_FOUND'}); });
  if (clientDirectory) {
    app.use(express.static(clientDirectory));
    app.get('/{*path}', (_req, res) => { res.sendFile(path.join(clientDirectory, 'index.html')); });
  }
  return app;
}
