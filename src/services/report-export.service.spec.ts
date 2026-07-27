/**
 * Unit tests for Report Export Service
 */

import { ReportExportService, ExportAuditData } from './report-export.service';

describe('ReportExportService', () => {
  const report: ExportAuditData = {
    auditId: 12,
    siteUrl: 'https://example.com',
    status: 'completed',
    startedAt: '2026-07-27T10:00:00.000Z',
    completedAt: '2026-07-27T10:05:00.000Z',
    summary: {
      errors: 2,
      warnings: 3,
      info: 1,
      total: 6,
    },
    pages: {
      total: 10,
      crawled: 10,
    },
    issues: [
      {
        id: 1,
        rule_id: 'on-page:missing-h1',
        severity: 'error',
        url: 'https://example.com/page-1',
        message: 'H1 heading is missing',
        data: { field: 'h1' },
      },
      {
        id: 2,
        rule_id: 'technical:redirect',
        severity: 'warning',
        url: 'https://example.com/page-2',
        message: 'Redirect response detected (301)',
        data: { statusCode: 301 },
      },
    ],
  };

  it('should build JSON report payload', () => {
    const json = ReportExportService.buildJsonReport(report);
    const parsed = JSON.parse(json);

    expect(parsed.auditId).toBe(12);
    expect(parsed.summary.errors).toBe(2);
    expect(parsed.issues).toHaveLength(2);
  });

  it('should build CSV issue export', () => {
    const csv = ReportExportService.buildCsvIssues(report);
    const lines = csv.split('\n');

    expect(lines[0]).toBe('issue_id,rule_id,severity,url,message,data');
    expect(lines[1]).toContain('"on-page:missing-h1"');
    expect(lines[1]).toContain('"H1 heading is missing"');
    expect(lines[1]).toContain('"{""field"":""h1""}"');
  });

  it('should build CSV summary export', () => {
    const csv = ReportExportService.buildCsvSummary(report);
    expect(csv).toContain('metric,value');
    expect(csv).toContain('"errors","2"');
    expect(csv).toContain('"pages_crawled","10"');
  });

  it('should build stable file names', () => {
    const fileName = ReportExportService.buildFileName('https://example.com', 'report', 'json');
    expect(fileName).toMatch(/^example\.com-report-\d{4}-\d{2}-\d{2}\.json$/);
  });
});
