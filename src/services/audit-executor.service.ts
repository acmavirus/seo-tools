/**
 * Audit Executor Service
 * Main service that orchestrates crawling + audit analysis
 */

import { WebCrawler } from '../crawler/crawler';
import { AuditService } from '../services/audit.service';
import { OnPageChecker } from '../checkers/on-page.checker';
import { TechnicalChecker } from '../checkers/technical.checker';
import { InternalLinkingChecker } from '../checkers/internal-linking.checker';
import { ContentQualityChecker } from '../checkers/content-quality.checker';
import { PerformanceChecker } from '../checkers/performance.checker';
import { AuditModel } from '../database/models/audit.model';
import { PageModel } from '../database/models/page.model';
import { IssueModel } from '../database/models/issue.model';
import { CrawledPage, SiteContext } from '../types';

export class AuditExecutorService {
  private auditService: AuditService;

  constructor() {
    this.auditService = new AuditService();
    this.auditService.registerChecker(new OnPageChecker());
    this.auditService.registerChecker(new TechnicalChecker());
    this.auditService.registerChecker(new InternalLinkingChecker());
    this.auditService.registerChecker(new ContentQualityChecker());
    this.auditService.registerChecker(new PerformanceChecker());
    // Register other checkers here as they're built
  }

  private getCrawlerOptions() {
    return {
      maxPages: this.parsePositiveInt(process.env.AUDIT_MAX_PAGES, 100, 1, 1000),
      timeout: this.parsePositiveInt(process.env.AUDIT_TIMEOUT_MS, 30000, 1000, 120000),
      maxDepth: this.parsePositiveInt(process.env.AUDIT_MAX_DEPTH, 3, 1, 20),
      userAgent: process.env.AUDIT_USER_AGENT || 'SEO-Audit-Tool/1.0',
    };
  }

  /**
   * Execute complete audit: crawl + analyze + save
   */
  async executeAudit(auditId: number, siteUrl: string): Promise<void> {
    try {
      await AuditModel.updateStatus(auditId, 'running');
      console.log(`[Audit #${auditId}] Starting audit for ${siteUrl}`);

      // 1. Crawl website
      console.log(`[Audit #${auditId}] Phase 1: Crawling website...`);
      const crawler = new WebCrawler(siteUrl, this.getCrawlerOptions());

      const crawledPages = await crawler.crawl((status) => {
        console.log(`[Audit #${auditId}] ${status}`);
      });

      if (crawledPages.length === 0) {
        throw new Error('No pages crawled');
      }

      console.log(
        `[Audit #${auditId}] Crawled ${crawledPages.length} pages`,
      );

      // 2. Save crawled pages to database
      console.log(`[Audit #${auditId}] Phase 2: Saving crawled pages...`);
      const pageIdMap = new Map<string, number>();

      for (const page of crawledPages) {
        const pageId = await PageModel.create(auditId, page);
        pageIdMap.set(page.url, pageId);
      }

      // 3. Build site context for analysis
      const siteContext: SiteContext = {
        baseUrl: siteUrl,
        pages: crawledPages,
        allUrls: new Set(crawledPages.map((p) => p.url)),
        internalLinks: this.buildLinkGraph(crawledPages, siteUrl),
      };

      // 4. Run audit checkers
      console.log(`[Audit #${auditId}] Phase 3: Running SEO analysis...`);
      const auditResult = await this.auditService.audit(siteContext);

      // 5. Save issues to database
      console.log(`[Audit #${auditId}] Phase 4: Saving issues...`);
      for (const issue of auditResult.issues) {
        const pageId = pageIdMap.get(issue.url);
        if (pageId) {
          await IssueModel.create(auditId, pageId, issue);
        }
      }

      // 6. Complete audit
      await AuditModel.complete(auditId, auditResult.totalPages, auditResult.totalIssues);

      console.log(
        `[Audit #${auditId}] ✅ Audit completed: ${auditResult.summary.errors} errors, ${auditResult.summary.warnings} warnings`,
      );
    } catch (error) {
      console.error(`[Audit #${auditId}] ❌ Error:`, error);
      await AuditModel.updateStatus(
        auditId,
        'failed',
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
  }

  /**
   * Build internal link graph
   */
  private buildLinkGraph(pages: CrawledPage[], baseUrl: string): Map<string, Set<string>> {
    const graph = new Map<string, Set<string>>();

    pages.forEach((page) => {
      if (!graph.has(page.url)) {
        graph.set(page.url, new Set());
      }

      const $ = require('cheerio').load(page.html);
      $('a[href]').each((_: number, el: any) => {
        const href = $(el).attr('href');
        if (href) {
          try {
            const url = new URL(href, page.url).href.split('#')[0];
            if (!this.isInternalUrl(url, baseUrl)) {
              return;
            }
            const links = graph.get(page.url)!;
            links.add(url);
          } catch {
            // Invalid URL, skip
          }
        }
      });
    });

    return graph;
  }

  private isInternalUrl(url: string, baseUrl: string): boolean {
    try {
      const target = new URL(url);
      const base = new URL(baseUrl);
      return target.hostname === base.hostname;
    } catch {
      return false;
    }
  }

  private parsePositiveInt(
    value: string | undefined,
    fallback: number,
    min: number,
    max: number,
  ): number {
    const parsed = parseInt(value || '', 10);
    if (Number.isNaN(parsed)) {
      return fallback;
    }

    return Math.min(max, Math.max(min, parsed));
  }
}
