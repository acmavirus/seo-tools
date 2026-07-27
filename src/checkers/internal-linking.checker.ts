/**
 * Internal Linking Checker
 * Checks: orphan pages and click depth from the homepage
 */

import { AuditIssue, Checker, CrawledPage, SiteContext } from '../types';

export class InternalLinkingChecker implements Checker {
  ruleId = 'internal-linking';
  private readonly maxRecommendedDepth = 3;

  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];

    const incomingLinks = this.getIncomingLinks(page.url, siteContext);
    const depth = this.getClickDepth(page.url, siteContext);

    if (page.url !== siteContext.baseUrl && incomingLinks.length === 0) {
      issues.push({
        ruleId: `${this.ruleId}:orphan-page`,
        severity: 'warning',
        url: page.url,
        message: 'This page has no internal links pointing to it',
        data: {
          recommendation: 'Add internal links from other pages or remove page if not needed',
        },
      });
    }

    if (depth !== null && depth > this.maxRecommendedDepth) {
      issues.push({
        ruleId: `${this.ruleId}:deep-page`,
        severity: 'info',
        url: page.url,
        message: `Page is ${depth} clicks away from the homepage`,
        data: {
          depth,
          recommendedMaxDepth: this.maxRecommendedDepth,
        },
      });
    }

    return issues;
  }

  private getIncomingLinks(pageUrl: string, siteContext: SiteContext): string[] {
    const incoming: string[] = [];

    siteContext.internalLinks.forEach((targets, sourceUrl) => {
      if (targets.has(pageUrl)) {
        incoming.push(sourceUrl);
      }
    });

    return incoming;
  }

  private getClickDepth(pageUrl: string, siteContext: SiteContext): number | null {
    const depths = new Map<string, number>();
    const queue: string[] = [siteContext.baseUrl];
    depths.set(siteContext.baseUrl, 0);

    while (queue.length > 0) {
      const currentUrl = queue.shift()!;
      const currentDepth = depths.get(currentUrl) ?? 0;
      const outgoing = siteContext.internalLinks.get(currentUrl);

      if (!outgoing) {
        continue;
      }

      for (const targetUrl of outgoing) {
        if (!siteContext.allUrls.has(targetUrl)) {
          continue;
        }

        const nextDepth = currentDepth + 1;
        const knownDepth = depths.get(targetUrl);

        if (knownDepth === undefined || nextDepth < knownDepth) {
          depths.set(targetUrl, nextDepth);
          queue.push(targetUrl);
        }
      }
    }

    return depths.get(pageUrl) ?? null;
  }
}
