/**
 * Express Application Setup
 * REST API for SEO Audit Tool
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { v4 as uuidv4 } from 'uuid';

// Routes
import auditRoutes from './routes/audits.routes';
import healthRoutes from './routes/health.routes';

// Middleware
export function createApp(): Express {
  const app = express();

  // Middleware: Security
  app.use(helmet());

  // Middleware: CORS
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
      credentials: true,
    }),
  );

  // Middleware: Body Parser
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // Middleware: Request ID
  app.use((req: Request, res: Response, next: NextFunction) => {
    req.id = req.get('x-request-id') || uuidv4();
    res.set('x-request-id', req.id);
    next();
  });

  // Middleware: Logger
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(
        `[${req.id}] ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`,
      );
    });
    next();
  });

  // Routes
  app.use('/health', healthRoutes);
  app.use('/api/audits', auditRoutes);

  // 404 Handler
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: 'Not Found',
      path: req.path,
      requestId: req.id,
    });
  });

  // Error Handler
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    console.error(`[${req.id}] Error:`, err);

    const statusCode = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';

    res.status(statusCode).json({
      error: message,
      statusCode,
      requestId: req.id,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
  });

  return app;
}

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      id: string;
    }
  }
}
