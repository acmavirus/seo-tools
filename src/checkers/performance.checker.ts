/**
 * Performance Checker
 * Checks: HTML page size, request count, and image optimization signals
 *
 * Note: True Core Web Vitals require a browser/runtime or PageSpeed data source.
 * This checker focuses on actionable signals available from the crawl HTML.
 */

import * as cheerio from 'cheerio';
import { AuditIssue, Checker, CrawledPage, SiteContext } from '../types';

export class PerformanceChecker implements Checker {
  ruleId = 'performance';

  private readonly largeHtmlThresholdBytes = 200_000;
  private readonly hugeHtmlThresholdBytes = 500_000;
  private readonly highRequestCountThreshold = 50;
  private readonly veryHighRequestCountThreshold = 100;

  check(page: CrawledPage, _siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];

    if (!this.isHtmlPage(page)) {
      return issues;
    }

    issues.push(...this.checkPageSize(page));
    issues.push(...this.checkRequestCount(page));
    issues.push(...this.checkImages(page));

    return issues;
  }

  private checkPageSize(page: CrawledPage): AuditIssue[] {
    const htmlBytes = Buffer.byteLength(page.html || '', 'utf8');

    if (htmlBytes < this.largeHtmlThresholdBytes) {
      return [];
    }

    const severity = htmlBytes >= this.hugeHtmlThresholdBytes ? 'warning' : 'info';

    return [
      {
        ruleId: `${this.ruleId}:large-html`,
        severity,
        url: page.url,
        message: `HTML payload is large (${this.formatBytes(htmlBytes)}). Consider reducing markup bloat.`,
        data: {
          htmlBytes,
          formattedSize: this.formatBytes(htmlBytes),
          recommendedMaxBytes: this.largeHtmlThresholdBytes,
        },
      },
    ];
  }

  private checkRequestCount(page: CrawledPage): AuditIssue[] {
    const $ = cheerio.load(page.html);
    const scripts = $('script[src]').length;
    const stylesheets = $('link[rel="stylesheet"]').length;
    const images = $('img[src]').length;
    const preloadLinks = $('link[rel="preload"]').length;
    const requests = scripts + stylesheets + images + preloadLinks;

    if (requests < this.highRequestCountThreshold) {
      return [];
    }

    const severity = requests >= this.veryHighRequestCountThreshold ? 'warning' : 'info';

    return [
      {
        ruleId: `${this.ruleId}:high-request-count`,
        severity,
        url: page.url,
        message: `Page loads many assets (${requests} discovered requests). Consider reducing page weight.`,
        data: {
          requestCount: requests,
          scripts,
          stylesheets,
          images,
          preloadLinks,
          recommendedMaxRequests: this.highRequestCountThreshold,
        },
      },
    ];
  }

  private checkImages(page: CrawledPage): AuditIssue[] {
    const $ = cheerio.load(page.html);
    const images = $('img');
    const issues: AuditIssue[] = [];

    if (images.length === 0) {
      return issues;
    }

    let missingDimensions = 0;
    let missingLazyLoading = 0;
    const oversizedImages: string[] = [];

    images.each((_, el) => {
      const src = $(el).attr('src') || '';
      const width = $(el).attr('width');
      const height = $(el).attr('height');
      const loading = ($(el).attr('loading') || '').toLowerCase();

      if (!width || !height) {
        missingDimensions++;
      }

      if (loading !== 'lazy') {
        missingLazyLoading++;
      }

      if (src.startsWith('data:') || src.length > 180) {
        oversizedImages.push(src.slice(0, 80));
      }
    });

    if (missingDimensions > 0) {
      issues.push({
        ruleId: `${this.ruleId}:missing-image-dimensions`,
        severity: 'info',
        url: page.url,
        message: `${missingDimensions} image(s) are missing width/height attributes`,
        data: {
          missingDimensions,
          totalImages: images.length,
        },
      });
    }

    if (missingLazyLoading > 0) {
      issues.push({
        ruleId: `${this.ruleId}:missing-lazy-loading`,
        severity: 'info',
        url: page.url,
        message: `${missingLazyLoading} image(s) do not use lazy loading`,
        data: {
          missingLazyLoading,
          totalImages: images.length,
        },
      });
    }

    if (oversizedImages.length > 0) {
      issues.push({
        ruleId: `${this.ruleId}:oversized-image-src`,
        severity: 'warning',
        url: page.url,
        message: `${oversizedImages.length} image(s) use inline/base64 or unusually long sources`,
        data: {
          samples: oversizedImages.slice(0, 5),
          count: oversizedImages.length,
        },
      });
    }

    return issues;
  }

  private formatBytes(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} B`;
    }

    const kb = bytes / 1024;
    if (kb < 1024) {
      return `${kb.toFixed(1)} KB`;
    }

    return `${(kb / 1024).toFixed(1)} MB`;
  }

  private isHtmlPage(page: CrawledPage): boolean {
    const contentType = page.headers['content-type'] || '';
    return (
      contentType.includes('text/html') ||
      contentType.includes('application/xhtml+xml') ||
      contentType === ''
    );
  }
}
