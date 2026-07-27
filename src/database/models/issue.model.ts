/**
 * Audit Issue Model
 */

import { query } from '../db';
import { AuditIssue } from '../../types';

export class IssueModel {
  /**
   * Create audit issue
   */
  static async create(
    auditRunId: number,
    pageId: number,
    issue: AuditIssue,
  ): Promise<void> {
    await query(
      `INSERT INTO audit_issues 
       (audit_run_id, page_id, rule_id, severity, url, message, data)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        auditRunId,
        pageId,
        issue.ruleId,
        issue.severity,
        issue.url,
        issue.message,
        JSON.stringify(issue.data || {}),
      ],
    );
  }

  /**
   * Batch create issues
   */
  static async createMany(
    auditRunId: number,
    pageId: number,
    issues: AuditIssue[],
  ): Promise<void> {
    if (issues.length === 0) return;

    const values = issues
      .map(
        (issue, idx) =>
          `($${idx * 7 + 1}, $${idx * 7 + 2}, $${idx * 7 + 3}, $${idx * 7 + 4}, $${idx * 7 + 5}, $${idx * 7 + 6}, $${idx * 7 + 7})`,
      )
      .join(',');

    const params: any[] = [];
    issues.forEach((issue) => {
      params.push(auditRunId, pageId, issue.ruleId, issue.severity, issue.url, issue.message, JSON.stringify(issue.data || {}));
    });

    await query(
      `INSERT INTO audit_issues 
       (audit_run_id, page_id, rule_id, severity, url, message, data)
       VALUES ${values}`,
      params,
    );
  }

  /**
   * Get issues by audit
   */
  static async getByAuditId(
    auditRunId: number,
    filters?: { ruleId?: string; severity?: string },
  ): Promise<any[]> {
    let sql = 'SELECT * FROM audit_issues WHERE audit_run_id = $1';
    const params: any[] = [auditRunId];

    if (filters?.ruleId) {
      sql += ` AND rule_id = $${params.length + 1}`;
      params.push(filters.ruleId);
    }

    if (filters?.severity) {
      sql += ` AND severity = $${params.length + 1}`;
      params.push(filters.severity);
    }

    sql += ' ORDER BY severity DESC, created_at DESC';

    const result = await query(sql, params);
    return result.rows;
  }

  /**
   * Count issues by severity
   */
  static async countBySeverity(auditRunId: number): Promise<{
    error: number;
    warning: number;
    info: number;
  }> {
    const result = await query(
      `SELECT 
        SUM(CASE WHEN severity = 'error' THEN 1 ELSE 0 END) as error,
        SUM(CASE WHEN severity = 'warning' THEN 1 ELSE 0 END) as warning,
        SUM(CASE WHEN severity = 'info' THEN 1 ELSE 0 END) as info
       FROM audit_issues 
       WHERE audit_run_id = $1`,
      [auditRunId],
    );

    return {
      error: parseInt(result.rows[0].error) || 0,
      warning: parseInt(result.rows[0].warning) || 0,
      info: parseInt(result.rows[0].info) || 0,
    };
  }

  /**
   * Get issues by page
   */
  static async getByPageId(pageId: number): Promise<any[]> {
    const result = await query(
      'SELECT * FROM audit_issues WHERE page_id = $1 ORDER BY severity DESC',
      [pageId],
    );
    return result.rows;
  }
}
