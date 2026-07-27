/**
 * Redis-backed audit queue.
 */

import { createRedisConnection, AUDIT_PROCESSING_KEY, AUDIT_QUEUE_KEY } from '../infra/redis';

export interface AuditQueueJob {
  auditId: number;
  siteUrl: string;
  enqueuedAt: string;
}

export interface ClaimedAuditQueueJob {
  raw: string;
  job: AuditQueueJob;
}

export interface AuditQueueClient {
  isOpen: boolean;
  connect(): Promise<void>;
  quit(): Promise<string>;
  lPush(key: string, value: string): Promise<number>;
  lRem(key: string, count: number, value: string): Promise<number>;
  lRange(key: string, start: number, stop: number): Promise<string[]>;
  del(key: string): Promise<number>;
  sendCommand(command: string[]): Promise<unknown>;
}

export class AuditQueueService {
  constructor(private readonly client: AuditQueueClient = createRedisConnection() as unknown as AuditQueueClient) {}

  static serialize(job: AuditQueueJob): string {
    return JSON.stringify(job);
  }

  static deserialize(raw: string): AuditQueueJob {
    const parsed = JSON.parse(raw) as Partial<AuditQueueJob>;

    if (typeof parsed.auditId !== 'number' || typeof parsed.siteUrl !== 'string' || typeof parsed.enqueuedAt !== 'string') {
      throw new Error('Invalid audit queue job payload');
    }

    return {
      auditId: parsed.auditId,
      siteUrl: parsed.siteUrl,
      enqueuedAt: parsed.enqueuedAt,
    };
  }

  async enqueueAudit(auditId: number, siteUrl: string): Promise<AuditQueueJob> {
    await this.ensureConnected();

    const job: AuditQueueJob = {
      auditId,
      siteUrl,
      enqueuedAt: new Date().toISOString(),
    };

    await this.client.lPush(AUDIT_QUEUE_KEY, AuditQueueService.serialize(job));
    return job;
  }

  async claimNextJob(timeoutSeconds = 5): Promise<ClaimedAuditQueueJob | null> {
    await this.ensureConnected();

    const raw = (await this.client.sendCommand([
      'BLMOVE',
      AUDIT_QUEUE_KEY,
      AUDIT_PROCESSING_KEY,
      'RIGHT',
      'LEFT',
      timeoutSeconds.toString(),
    ])) as string | null;

    if (!raw) {
      return null;
    }

    return {
      raw,
      job: AuditQueueService.deserialize(raw),
    };
  }

  async acknowledgeJob(raw: string): Promise<void> {
    await this.ensureConnected();
    await this.client.lRem(AUDIT_PROCESSING_KEY, 1, raw);
  }

  async recoverProcessingJobs(): Promise<number> {
    await this.ensureConnected();
    const jobs = await this.client.lRange(AUDIT_PROCESSING_KEY, 0, -1);

    if (jobs.length === 0) {
      return 0;
    }

    await this.client.del(AUDIT_PROCESSING_KEY);

    for (const raw of jobs.reverse()) {
      await this.client.lPush(AUDIT_QUEUE_KEY, raw);
    }

    return jobs.length;
  }

  async disconnect(): Promise<void> {
    if (this.client.isOpen) {
      await this.client.quit();
    }
  }

  private async ensureConnected(): Promise<void> {
    if (!this.client.isOpen) {
      await this.client.connect();
    }
  }
}
