/**
 * Unit tests for Audit Comparison Service
 */

import { AuditComparisonService } from './audit-comparison.service';

describe('AuditComparisonService', () => {
  it('should classify new, resolved, and unchanged issues', () => {
    const comparison = AuditComparisonService.compare({
      current: {
        auditId: 2,
        siteUrl: 'https://example.com',
        summary: { errors: 2, warnings: 1, info: 1, total: 4 },
        issues: [
          {
            rule_id: 'on-page:missing-h1',
            severity: 'error',
            url: 'https://example.com/a',
            message: 'H1 missing',
            data: { field: 'h1' },
          },
          {
            rule_id: 'technical:redirect',
            severity: 'warning',
            url: 'https://example.com/b',
            message: 'Redirect response detected',
          },
          {
            rule_id: 'content-quality:thin-content',
            severity: 'info',
            url: 'https://example.com/c',
            message: 'Content is too thin',
          },
        ],
      },
      previous: {
        auditId: 1,
        siteUrl: 'https://example.com',
        summary: { errors: 3, warnings: 2, info: 0, total: 5 },
        issues: [
          {
            rule_id: 'on-page:missing-h1',
            severity: 'error',
            url: 'https://example.com/a',
            message: 'H1 missing',
            data: { field: 'h1' },
          },
          {
            rule_id: 'technical:server-error',
            severity: 'error',
            url: 'https://example.com/old',
            message: 'Server error (500)',
          },
          {
            rule_id: 'technical:redirect',
            severity: 'warning',
            url: 'https://example.com/b',
            message: 'Redirect response detected',
          },
        ],
      },
    });

    expect(comparison.counts).toEqual({
      new: 1,
      resolved: 1,
      unchanged: 2,
    });
    expect(comparison.issues.new[0].rule_id).toBe('content-quality:thin-content');
    expect(comparison.issues.resolved[0].rule_id).toBe('technical:server-error');
    expect(comparison.summary.delta).toEqual({
      errors: -1,
      warnings: -1,
      info: 1,
      total: -1,
    });
  });

  it('should use stable signatures including data payload', () => {
    const baseIssue = {
      rule_id: 'on-page:duplicate-title',
      severity: 'warning' as const,
      url: 'https://example.com/a',
      message: 'Duplicate title',
      data: { title: 'Example Title' },
    };

    const sameSignature = AuditComparisonService.signature({
      ...baseIssue,
      data: { title: 'Example Title' },
    });

    const differentSignature = AuditComparisonService.signature({
      ...baseIssue,
      data: { title: 'Different Title' },
    });

    expect(sameSignature).not.toEqual(differentSignature);
  });
});
