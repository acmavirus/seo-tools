/**
 * Audit Service
 * Orchestrates all checkers to run audit on a site
 */

import { Checker, AuditResult, AuditIssue, CrawledPage, SiteContext } from '../types';

export class AuditService {
  private checkers: Checker[] = [];

  registerChecker(checker: Checker): void {
    this.checkers.push(checker);
  }

  registerCheckers(checkers: Checker[]): void {
    this.checkers.push(...checkers);
  }

  async audit(siteContext: SiteContext): Promise<AuditResult> {
    const allIssues: AuditIssue[] = [];

    // Run each checker on each page
    for (const page of siteContext.pages) {
      for (const checker of this.checkers) {
        try {
          const issues = checker.check(page, siteContext);
          allIssues.push(...issues);
        } catch (error) {
          console.error(
            `Error running checker ${checker.ruleId} on ${page.url}:`,
            error,
          );
        }
      }
    }

    // Summarize issues
    const summary = {
      errors: allIssues.filter((i) => i.severity === 'error').length,
      warnings: allIssues.filter((i) => i.severity === 'warning').length,
      info: allIssues.filter((i) => i.severity === 'info').length,
    };

    return {
      siteUrl: siteContext.baseUrl,
      totalPages: siteContext.pages.length,
      totalIssues: allIssues.length,
      issues: allIssues.sort((a, b) => {
        // Sort by severity (errors first, then warnings, then info)
        const severityOrder = { error: 0, warning: 1, info: 2 };
        return severityOrder[a.severity] - severityOrder[b.severity];
      }),
      summary,
      generatedAt: new Date(),
    };
  }
}
