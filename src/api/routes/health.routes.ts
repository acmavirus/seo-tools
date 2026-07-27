/**
 * Health Check Routes
 */

import { Router, Request, Response } from 'express';

const router = Router();

router.get('/', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: '1.0.0',
  });
});

router.get('/ready', (req: Request, res: Response) => {
  // Check database connection, Redis, etc.
  res.status(200).json({
    status: 'ready',
    database: 'connected', // TODO: actual check
    redis: 'connected', // TODO: actual check
  });
});

export default router;
