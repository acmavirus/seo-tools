/**
 * SEO Audit Worker
 * Claims audit jobs from Redis and processes them asynchronously.
 */

import dotenv from 'dotenv';
import { AuditExecutorService } from '../services/audit-executor.service';
import { AuditQueueService, ClaimedAuditQueueJob } from '../queue/audit-queue.service';

dotenv.config();

export interface AuditQueueHandler {
  claimNextJob(timeoutSeconds?: number): Promise<ClaimedAuditQueueJob | null>;
  acknowledgeJob(raw: string): Promise<void>;
  recoverProcessingJobs(): Promise<number>;
}

export interface AuditExecutorLike {
  executeAudit(auditId: number, siteUrl: string): Promise<void>;
}

export interface AuditWorkerDependencies {
  queue: AuditQueueHandler;
  executor: AuditExecutorLike;
}

export class AuditWorker {
  constructor(private readonly deps: AuditWorkerDependencies) {}

  async processNextJob(timeoutSeconds = 5): Promise<boolean> {
    const claimed = await this.deps.queue.claimNextJob(timeoutSeconds);

    if (!claimed) {
      return false;
    }

    await this.handleClaimedJob(claimed);
    return true;
  }

  async recover(): Promise<number> {
    return this.deps.queue.recoverProcessingJobs();
  }

  async start(): Promise<void> {
    const recovered = await this.recover();
    if (recovered > 0) {
      console.log(`[Worker] Recovered ${recovered} in-flight audit job(s)`);
    }

    console.log('[Worker] Audit worker is running');

    // Block on Redis for the next job and keep processing forever.
    while (true) {
      await this.processNextJob(5);
    }
  }

  private async handleClaimedJob(claimed: ClaimedAuditQueueJob): Promise<void> {
    const { job, raw } = claimed;

    try {
      console.log(`[Worker] Processing audit #${job.auditId} for ${job.siteUrl}`);
      await this.deps.executor.executeAudit(job.auditId, job.siteUrl);
    } catch (error) {
      console.error(`[Worker] Audit #${job.auditId} failed`, error);
    } finally {
      await this.deps.queue.acknowledgeJob(raw);
    }
  }
}

async function main() {
  const worker = new AuditWorker({
    queue: new AuditQueueService(),
    executor: new AuditExecutorService(),
  });

  const shutdown = async () => {
    console.log('[Worker] Shutting down...');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await worker.start();
}

if (require.main === module) {
  main().catch((error) => {
    console.error('[Worker] Fatal error:', error);
    process.exit(1);
  });
}
