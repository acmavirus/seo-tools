/**
 * Technical SEO Checker
 * Checks: HTTP status codes, empty responses, content type, and broken internal links
 */

import * as cheerio from 'cheerio';
import { AuditIssue, Checker, CrawledPage, SiteContext } from '../types';

export class TechnicalChecker implements Checker {
  ruleId = 'technical';

  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];

    issues.push(...this.checkHttpStatus(page));
    issues.push(...this.checkResponseBody(page));
    issues.push(...this.checkInternalLinks(page, siteContext));

    return issues;
  }

  private checkHttpStatus(page: CrawledPage): AuditIssue[] {
    const issues: AuditIssue[] = [];

    if (page.statusCode === 404) {
      issues.push({
        ruleId: `${this.ruleId}:not-found`,
        severity: 'error',
        url: page.url,
        message: 'Page returns 404 Not Found',
        data: { statusCode: page.statusCode },
      });
      return issues;
    }

    if (page.statusCode >= 500) {
      issues.push({
        ruleId: `${this.ruleId}:server-error`,
        severity: 'error',
        url: page.url,
        message: `Server error (${page.statusCode})`,
        data: { statusCode: page.statusCode },
      });
      return issues;
    }

    if (page.statusCode >= 300 && page.statusCode < 400) {
      issues.push({
        ruleId: `${this.ruleId}:redirect`,
        severity: 'warning',
        url: page.url,
        message: `Redirect response detected (${page.statusCode})`,
        data: {
          statusCode: page.statusCode,
          location: page.headers.location,
        },
      });
    }

    return issues;
  }

  private checkResponseBody(page: CrawledPage): AuditIssue[] {
    const issues: AuditIssue[] = [];
    const contentType = page.headers['content-type'] || '';
    const isHtml = contentType.includes('text/html') || contentType.includes('application/xhtml+xml');
    const hasHtmlBody = Boolean(page.html && page.html.trim().length > 0);

    if (page.statusCode === 0) {
      issues.push({
        ruleId: `${this.ruleId}:fetch-failed`,
        severity: 'error',
        url: page.url,
        message: 'Page could not be fetched successfully',
        data: { statusCode: page.statusCode },
      });
      return issues;
    }

    if (!isHtml) {
      issues.push({
        ruleId: `${this.ruleId}:non-html-response`,
        severity: 'info',
        url: page.url,
        message: 'Non-HTML response detected and skipped by the HTML audit pipeline',
        data: { contentType: contentType || 'unknown' },
      });
      return issues;
    }

    if (!hasHtmlBody) {
      issues.push({
        ruleId: `${this.ruleId}:empty-response`,
        severity: 'error',
        url: page.url,
        message: 'HTML response is empty',
        data: { contentType: contentType || 'unknown' },
      });
      return issues;
    }

    const $ = cheerio.load(page.html);
    const bodyText = $('body').text().trim();
    if (!bodyText) {
      issues.push({
        ruleId: `${this.ruleId}:empty-body-content`,
        severity: 'warning',
        url: page.url,
        message: 'Page HTML exists but body content is empty',
        data: { contentType: contentType || 'unknown' },
      });
    }

    return issues;
  }

  private checkInternalLinks(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const outgoingLinks = siteContext.internalLinks.get(page.url);
    if (!outgoingLinks || outgoingLinks.size === 0) {
      return [];
    }

    const brokenInternalLinks = Array.from(outgoingLinks).filter((targetUrl) => {
      return this.isInternalUrl(targetUrl, siteContext.baseUrl) && !siteContext.allUrls.has(targetUrl);
    });

    if (brokenInternalLinks.length === 0) {
      return [];
    }

    return [
      {
        ruleId: `${this.ruleId}:broken-internal-link`,
        severity: 'warning',
        url: page.url,
        message: `Found ${brokenInternalLinks.length} broken internal link(s)`,
        data: {
          brokenUrls: brokenInternalLinks.slice(0, 20),
          brokenCount: brokenInternalLinks.length,
        },
      },
    ];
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
}
