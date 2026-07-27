/**
 * Audit Model - Database Operations
 */

import { query } from '../db';

export interface CreateAuditInput {
  siteUrl: string;
}

export interface AuditRun {
  id: number;
  site_url: string;
  started_at: Date;
  completed_at: Date | null;
  total_pages: number;
  total_issues: number;
  status: 'queued' | 'running' | 'completed' | 'failed';
  error_message: string | null;
  created_at: Date;
  updated_at: Date;
}

export class AuditModel {
  /**
   * Create new audit run
   */
  static async create(siteUrl: string): Promise<AuditRun> {
    const result = await query(
      `INSERT INTO audit_runs (site_url, status, started_at)
       VALUES ($1, 'queued', CURRENT_TIMESTAMP)
       RETURNING *`,
      [siteUrl],
    );
    return result.rows[0];
  }

  /**
   * Get audit by ID
   */
  static async getById(id: number): Promise<AuditRun | null> {
    const result = await query('SELECT * FROM audit_runs WHERE id = $1', [id]);
    return result.rows[0] || null;
  }

  /**
   * Get all audits
   */
  static async getAll(limit: number = 20, offset: number = 0): Promise<AuditRun[]> {
    const result = await query(
      `SELECT * FROM audit_runs 
       ORDER BY created_at DESC 
       LIMIT $1 OFFSET $2`,
      [limit, offset],
    );
    return result.rows;
  }

  /**
   * Update audit status
   */
  static async updateStatus(
    id: number,
    status: 'queued' | 'running' | 'completed' | 'failed',
    errorMessage?: string,
  ): Promise<void> {
    await query(
      `UPDATE audit_runs 
       SET status = $1, error_message = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [status, errorMessage || null, id],
    );
  }

  /**
   * Complete audit with summary
   */
  static async complete(
    id: number,
    totalPages: number,
    totalIssues: number,
  ): Promise<void> {
    await query(
      `UPDATE audit_runs 
       SET status = 'completed', total_pages = $1, total_issues = $2, 
           completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [totalPages, totalIssues, id],
    );
  }

  /**
   * Count total audits
   */
  static async count(): Promise<number> {
    const result = await query('SELECT COUNT(*) as count FROM audit_runs');
    return parseInt(result.rows[0].count);
  }

  /**
   * Get the most recent audit before the given audit ID for the same site
   */
  static async getPreviousBySiteUrl(
    siteUrl: string,
    beforeAuditId: number,
  ): Promise<AuditRun | null> {
    const result = await query(
      `SELECT *
       FROM audit_runs
       WHERE site_url = $1 AND id < $2
       ORDER BY id DESC
       LIMIT 1`,
      [siteUrl, beforeAuditId],
    );

    return result.rows[0] || null;
  }
}
