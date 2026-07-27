/**
 * Audit Comparison Service
 * Produces regression and improvement summaries between two audits.
 */

export interface ComparisonIssue {
  rule_id: string;
  severity: 'error' | 'warning' | 'info';
  url: string;
  message: string;
  data?: unknown;
}

export interface AuditComparisonInput {
  current: {
    auditId: number;
    siteUrl: string;
    summary: {
      errors: number;
      warnings: number;
      info: number;
      total: number;
    };
    issues: ComparisonIssue[];
  };
  previous: {
    auditId: number;
    siteUrl: string;
    summary: {
      errors: number;
      warnings: number;
      info: number;
      total: number;
    };
    issues: ComparisonIssue[];
  };
}

export interface AuditComparisonResult {
  siteUrl: string;
  currentAuditId: number;
  previousAuditId: number;
  comparisonType: 'run-to-run';
  summary: {
    current: AuditComparisonInput['current']['summary'];
    previous: AuditComparisonInput['previous']['summary'];
    delta: {
      errors: number;
      warnings: number;
      info: number;
      total: number;
    };
  };
  issues: {
    new: ComparisonIssue[];
    resolved: ComparisonIssue[];
    unchanged: ComparisonIssue[];
  };
  counts: {
    new: number;
    resolved: number;
    unchanged: number;
  };
}

export class AuditComparisonService {
  static compare(input: AuditComparisonInput): AuditComparisonResult {
    const currentMap = new Map(
      input.current.issues.map((issue) => [this.signature(issue), issue]),
    );
    const previousMap = new Map(
      input.previous.issues.map((issue) => [this.signature(issue), issue]),
    );

    const newIssues: ComparisonIssue[] = [];
    const resolvedIssues: ComparisonIssue[] = [];
    const unchangedIssues: ComparisonIssue[] = [];

    currentMap.forEach((issue, signature) => {
      if (previousMap.has(signature)) {
        unchangedIssues.push(issue);
      } else {
        newIssues.push(issue);
      }
    });

    previousMap.forEach((issue, signature) => {
      if (!currentMap.has(signature)) {
        resolvedIssues.push(issue);
      }
    });

    return {
      siteUrl: input.current.siteUrl,
      currentAuditId: input.current.auditId,
      previousAuditId: input.previous.auditId,
      comparisonType: 'run-to-run',
      summary: {
        current: input.current.summary,
        previous: input.previous.summary,
        delta: {
          errors: input.current.summary.errors - input.previous.summary.errors,
          warnings: input.current.summary.warnings - input.previous.summary.warnings,
          info: input.current.summary.info - input.previous.summary.info,
          total: input.current.summary.total - input.previous.summary.total,
        },
      },
      issues: {
        new: newIssues,
        resolved: resolvedIssues,
        unchanged: unchangedIssues,
      },
      counts: {
        new: newIssues.length,
        resolved: resolvedIssues.length,
        unchanged: unchangedIssues.length,
      },
    };
  }

  static signature(issue: ComparisonIssue): string {
    return [
      issue.rule_id,
      issue.severity,
      issue.url,
      issue.message,
      this.normalizeData(issue.data),
    ].join('|');
  }

  private static normalizeData(data: unknown): string {
    if (data === null || data === undefined) {
      return '';
    }

    if (typeof data === 'string') {
      return data;
    }

    try {
      return this.stableStringify(data);
    } catch {
      return String(data);
    }
  }

  private static stableStringify(value: unknown): string {
    if (value === null || value === undefined) {
      return '';
    }

    if (Array.isArray(value)) {
      return `[${value.map((item) => this.stableStringify(item)).join(',')}]`;
    }

    if (typeof value === 'object') {
      const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
        a.localeCompare(b),
      );
      return `{${entries
        .map(([key, entryValue]) => `${JSON.stringify(key)}:${this.stableStringify(entryValue)}`)
        .join(',')}}`;
    }

    return JSON.stringify(value);
  }
}
