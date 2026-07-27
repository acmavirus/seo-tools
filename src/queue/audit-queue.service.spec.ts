/**
 * Unit tests for Audit Queue Service helpers
 */

import { AuditQueueService } from './audit-queue.service';

describe('AuditQueueService helpers', () => {
  it('should serialize and deserialize a valid job payload', () => {
    const job = {
      auditId: 42,
      siteUrl: 'https://example.com',
      enqueuedAt: '2026-07-27T10:00:00.000Z',
    };

    const raw = AuditQueueService.serialize(job);
    const parsed = AuditQueueService.deserialize(raw);

    expect(parsed).toEqual(job);
  });

  it('should reject invalid payloads', () => {
    expect(() => AuditQueueService.deserialize('{"auditId":"bad"}')).toThrow(
      'Invalid audit queue job payload',
    );
  });
});
