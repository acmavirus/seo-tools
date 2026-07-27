/**
 * Crawled Page Model
 */

import { query } from '../db';
import { CrawledPage } from '../../types';

export class PageModel {
  /**
   * Create crawled page record
   */
  static async create(auditRunId: number, page: Partial<CrawledPage>): Promise<number> {
    const result = await query(
      `INSERT INTO crawled_pages 
       (audit_run_id, url, status_code, title, meta_description, canonical_url, html_content, crawled_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
       RETURNING id`,
      [
        auditRunId,
        page.url,
        page.statusCode,
        page.title || null,
        page.metaDescription || null,
        page.canonical || null,
        page.html || null,
      ],
    );
    return result.rows[0].id;
  }

  /**
   * Get page by audit run and URL
   */
  static async getByUrl(auditRunId: number, url: string): Promise<any | null> {
    const result = await query(
      'SELECT * FROM crawled_pages WHERE audit_run_id = $1 AND url = $2',
      [auditRunId, url],
    );
    return result.rows[0] || null;
  }

  /**
   * Get all pages for audit
   */
  static async getByAuditId(auditRunId: number): Promise<any[]> {
    const result = await query(
      'SELECT * FROM crawled_pages WHERE audit_run_id = $1 ORDER BY url',
      [auditRunId],
    );
    return result.rows;
  }

  /**
   * Count pages for audit
   */
  static async countByAuditId(auditRunId: number): Promise<number> {
    const result = await query(
      'SELECT COUNT(*) as count FROM crawled_pages WHERE audit_run_id = $1',
      [auditRunId],
    );
    return parseInt(result.rows[0].count);
  }
}
