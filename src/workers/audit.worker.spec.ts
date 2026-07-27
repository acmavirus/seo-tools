/**
 * Unit tests for Audit Worker
 */

import { AuditWorker, AuditWorkerDependencies } from './audit.worker';

describe('AuditWorker', () => {
  const createDeps = (): AuditWorkerDependencies => ({
    queue: {
      claimNextJob: jest.fn(),
      acknowledgeJob: jest.fn(),
      recoverProcessingJobs: jest.fn(),
    },
    executor: {
      executeAudit: jest.fn(),
    },
  });

  it('should process a claimed job and acknowledge it', async () => {
    const deps = createDeps();
    const worker = new AuditWorker(deps);

    const raw = '{"auditId":1,"siteUrl":"https://example.com","enqueuedAt":"2026-07-27T10:00:00.000Z"}';
    (deps.queue.claimNextJob as jest.Mock).mockResolvedValue({
      raw,
      job: {
        auditId: 1,
        siteUrl: 'https://example.com',
        enqueuedAt: '2026-07-27T10:00:00.000Z',
      },
    });

    await worker.processNextJob();

    expect(deps.executor.executeAudit).toHaveBeenCalledWith(1, 'https://example.com');
    expect(deps.queue.acknowledgeJob).toHaveBeenCalledWith(raw);
  });

  it('should return false when no job is available', async () => {
    const deps = createDeps();
    const worker = new AuditWorker(deps);

    (deps.queue.claimNextJob as jest.Mock).mockResolvedValue(null);

    await expect(worker.processNextJob()).resolves.toBe(false);
    expect(deps.executor.executeAudit).not.toHaveBeenCalled();
    expect(deps.queue.acknowledgeJob).not.toHaveBeenCalled();
  });

  it('should recover in-flight jobs on startup', async () => {
    const deps = createDeps();
    const worker = new AuditWorker(deps);

    (deps.queue.recoverProcessingJobs as jest.Mock).mockResolvedValue(2);

    await expect(worker.recover()).resolves.toBe(2);
    expect(deps.queue.recoverProcessingJobs).toHaveBeenCalled();
  });
});
