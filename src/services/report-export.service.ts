/**
 * Report Export Service
 * Converts audit data into JSON and CSV exports.
 */

export interface ExportAuditData {
  auditId: number;
  siteUrl: string;
  status: string;
  startedAt: string | Date | null;
  completedAt: string | Date | null;
  summary: {
    errors: number;
    warnings: number;
    info: number;
    total: number;
  };
  pages: {
    total: number;
    crawled: number;
  };
  issues: Array<{
    id?: number;
    rule_id: string;
    severity: 'error' | 'warning' | 'info';
    url: string;
    message: string;
    data?: unknown;
  }>;
}

export class ReportExportService {
  static buildJsonReport(report: ExportAuditData): string {
    return JSON.stringify(
      {
        auditId: report.auditId,
        siteUrl: report.siteUrl,
        status: report.status,
        startedAt: report.startedAt,
        completedAt: report.completedAt,
        summary: report.summary,
        pages: report.pages,
        issues: report.issues,
      },
      null,
      2,
    );
  }

  static buildCsvIssues(report: ExportAuditData): string {
    const headers = ['issue_id', 'rule_id', 'severity', 'url', 'message', 'data'];
    const rows = report.issues.map((issue) => [
      issue.id ?? '',
      issue.rule_id,
      issue.severity,
      issue.url,
      issue.message,
      typeof issue.data === 'string' ? issue.data : JSON.stringify(issue.data ?? {}),
    ]);

    return [headers.join(','), ...rows.map((row) => row.map((value) => this.csvEscape(String(value))).join(','))].join('\n');
  }

  static buildCsvSummary(report: ExportAuditData): string {
    const headers = ['metric', 'value'];
    const rows = [
      ['audit_id', report.auditId],
      ['site_url', report.siteUrl],
      ['status', report.status],
      ['started_at', this.stringifyDate(report.startedAt)],
      ['completed_at', this.stringifyDate(report.completedAt)],
      ['pages_total', report.pages.total],
      ['pages_crawled', report.pages.crawled],
      ['errors', report.summary.errors],
      ['warnings', report.summary.warnings],
      ['info', report.summary.info],
      ['issues_total', report.summary.total],
    ];

    return [headers.join(','), ...rows.map((row) => row.map((value) => this.csvEscape(String(value))).join(','))].join('\n');
  }

  static buildFileName(siteUrl: string, suffix: string, extension: string): string {
    const host = this.sanitizeForFileName(new URL(siteUrl).hostname);
    const date = new Date().toISOString().slice(0, 10);
    return `${host}-${suffix}-${date}.${extension}`;
  }

  private static stringifyDate(value: string | Date | null): string {
    if (!value) {
      return '';
    }

    return value instanceof Date ? value.toISOString() : value;
  }

  private static csvEscape(value: string): string {
    const escaped = value.replace(/"/g, '""');
    return `"${escaped}"`;
  }

  private static sanitizeForFileName(value: string): string {
    return value.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^-+|-+$/g, '');
  }
}
