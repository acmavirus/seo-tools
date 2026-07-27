/**
 * Health Check Routes
 */

import { Router, Request, Response } from 'express';
import { query } from '../../database/db';
import { createRedisConnection } from '../../infra/redis';

const router = Router();

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`${label} timeout`)), timeoutMs);
    promise
      .then((result) => {
        clearTimeout(timeout);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timeout);
        reject(error);
      });
  });
}

router.get('/', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: '1.0.0',
  });
});

router.get('/ready', async (req: Request, res: Response) => {
  const dbCheck = withTimeout(query('SELECT 1 AS ok'), 2000, 'database');
  const redisCheck = withTimeout((async () => {
    const client = createRedisConnection();
    try {
      await client.connect();
      const pong = await client.ping();
      return pong === 'PONG';
    } finally {
      await client.quit().catch(() => undefined);
    }
  })(), 2000, 'redis');

  const [databaseResult, redisResult] = await Promise.allSettled([dbCheck, redisCheck]);

  const databaseHealthy = databaseResult.status === 'fulfilled';
  const redisHealthy = redisResult.status === 'fulfilled' && Boolean(redisResult.value);
  const ready = databaseHealthy && redisHealthy;

  res.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'degraded',
    database: databaseHealthy ? 'connected' : 'down',
    redis: redisHealthy ? 'connected' : 'down',
  });
});

export default router;
