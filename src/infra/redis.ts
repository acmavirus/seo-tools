/**
 * Redis helpers shared across health checks, queue, and worker processes.
 */

import { createClient } from 'redis';

export const AUDIT_QUEUE_KEY = 'seo:audit:jobs';
export const AUDIT_PROCESSING_KEY = 'seo:audit:jobs:processing';

export function buildRedisUrl(): string {
  if (process.env.REDIS_URL) {
    return process.env.REDIS_URL;
  }

  const host = process.env.REDIS_HOST || 'localhost';
  const port = parseInt(process.env.REDIS_PORT || '6379', 10);
  const password = process.env.REDIS_PASSWORD;

  if (password) {
    return `redis://:${encodeURIComponent(password)}@${host}:${port}`;
  }

  return `redis://${host}:${port}`;
}

export function createRedisConnection() {
  return createClient({ url: buildRedisUrl() });
}
