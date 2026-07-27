/**
 * On-page SEO Checker
 * Checks: Title, Meta Description, H1, Heading Hierarchy, Alt texts, Canonical
 */

import { Checker, AuditIssue, CrawledPage, SiteContext } from '../types';
import * as cheerio from 'cheerio';

export class OnPageChecker implements Checker {
  ruleId = 'on-page';

  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];

    // Parse HTML
    const $ = cheerio.load(page.html);

    // Check meta title
    issues.push(...this.checkMetaTitle(page, $, siteContext));

    // Check meta description
    issues.push(...this.checkMetaDescription(page, $, siteContext));

    // Check H1
    issues.push(...this.checkH1(page, $));

    // Check heading hierarchy
    issues.push(...this.checkHeadingHierarchy(page, $));

    // Check alt text
    issues.push(...this.checkAltText(page, $));

    // Check canonical tag
    issues.push(...this.checkCanonical(page, $));

    return issues;
  }

  private checkMetaTitle(
    page: CrawledPage,
    $: cheerio.CheerioAPI,
    siteContext: SiteContext,
  ): AuditIssue[] {
    const issues: AuditIssue[] = [];
    const titleElement = $('head title').first();
    const titleText = titleElement.text().trim();

    // Check if title exists
    if (!titleText) {
      issues.push({
        ruleId: `${this.ruleId}:missing-title`,
        severity: 'error',
        url: page.url,
        message: 'Meta title is missing',
        data: { field: 'title' },
      });
      return issues;
    }

    // Check title length (50-60 optimal)
    const titleLength = titleText.length;
    if (titleLength < 30) {
      issues.push({
        ruleId: `${this.ruleId}:title-too-short`,
        severity: 'warning',
        url: page.url,
        message: `Meta title is too short (${titleLength} chars). Recommended: 50-60 characters.`,
        data: { length: titleLength, title: titleText },
      });
    } else if (titleLength > 70) {
      issues.push({
        ruleId: `${this.ruleId}:title-too-long`,
        severity: 'warning',
        url: page.url,
        message: `Meta title is too long (${titleLength} chars). Recommended: 50-60 characters.`,
        data: { length: titleLength, title: titleText },
      });
    }

    // Check for duplicate titles across site
    const duplicateTitles = this.findDuplicateTitles(siteContext, titleText);
    if (duplicateTitles.length > 1) {
      issues.push({
        ruleId: `${this.ruleId}:duplicate-title`,
        severity: 'warning',
        url: page.url,
        message: `Meta title is duplicated on ${duplicateTitles.length} pages`,
        data: { title: titleText, duplicateUrls: duplicateTitles },
      });
    }

    return issues;
  }

  private checkMetaDescription(
    page: CrawledPage,
    $: cheerio.CheerioAPI,
    siteContext: SiteContext,
  ): AuditIssue[] {
    const issues: AuditIssue[] = [];
    const metaDesc = $('head meta[name="description"]').attr('content')?.trim() || '';

    // Check if description exists
    if (!metaDesc) {
      issues.push({
        ruleId: `${this.ruleId}:missing-meta-description`,
        severity: 'error',
        url: page.url,
        message: 'Meta description is missing',
        data: { field: 'description' },
      });
      return issues;
    }

    // Check description length (150-160 optimal)
    const descLength = metaDesc.length;
    if (descLength < 120) {
      issues.push({
        ruleId: `${this.ruleId}:meta-description-too-short`,
        severity: 'warning',
        url: page.url,
        message: `Meta description is too short (${descLength} chars). Recommended: 150-160 characters.`,
        data: { length: descLength, description: metaDesc },
      });
    } else if (descLength > 180) {
      issues.push({
        ruleId: `${this.ruleId}:meta-description-too-long`,
        severity: 'warning',
        url: page.url,
        message: `Meta description is too long (${descLength} chars). Recommended: 150-160 characters.`,
        data: { length: descLength, description: metaDesc },
      });
    }

    // Check for duplicate descriptions across site
    const duplicateDescs = this.findDuplicateDescriptions(siteContext, metaDesc);
    if (duplicateDescs.length > 1) {
      issues.push({
        ruleId: `${this.ruleId}:duplicate-meta-description`,
        severity: 'warning',
        url: page.url,
        message: `Meta description is duplicated on ${duplicateDescs.length} pages`,
        data: { description: metaDesc, duplicateUrls: duplicateDescs },
      });
    }

    return issues;
  }

  private checkH1(page: CrawledPage, $: cheerio.CheerioAPI): AuditIssue[] {
    const issues: AuditIssue[] = [];
    const h1Elements = $('h1');
    const h1Count = h1Elements.length;

    // Check if H1 exists
    if (h1Count === 0) {
      issues.push({
        ruleId: `${this.ruleId}:missing-h1`,
        severity: 'error',
        url: page.url,
        message: 'H1 heading is missing',
        data: { field: 'h1' },
      });
      return issues;
    }

    // Check if multiple H1 exist
    if (h1Count > 1) {
      const h1Texts = h1Elements.map((_, el) => $(el).text().trim()).get();
      issues.push({
        ruleId: `${this.ruleId}:multiple-h1`,
        severity: 'error',
        url: page.url,
        message: `Found ${h1Count} H1 headings. Should have exactly 1.`,
        data: { count: h1Count, h1Texts },
      });
      return issues;
    }

    // Check if H1 is similar to title
    const h1Text = h1Elements.first().text().trim();
    const titleElement = $('head title').first();
    const titleText = titleElement.text().trim();

    if (titleText && this.isSimilarText(h1Text, titleText)) {
      issues.push({
        ruleId: `${this.ruleId}:h1-same-as-title`,
        severity: 'info',
        url: page.url,
        message: 'H1 and page title are identical. Consider making them distinct.',
        data: { h1: h1Text, title: titleText },
      });
    }

    return issues;
  }

  private checkHeadingHierarchy(page: CrawledPage, $: cheerio.CheerioAPI): AuditIssue[] {
    const issues: AuditIssue[] = [];
    const headings: Array<{ level: number; text: string }> = [];

    // Extract all headings in order
    $('h1, h2, h3, h4, h5, h6').each((_, el) => {
      const tag = el.name;
      const level = parseInt(tag.charAt(1));
      const text = $(el).text().trim();
      headings.push({ level, text });
    });

    if (headings.length === 0) return issues;

    // Check hierarchy (should start with H1)
    if (headings[0].level !== 1) {
      issues.push({
        ruleId: `${this.ruleId}:hierarchy-not-starting-with-h1`,
        severity: 'warning',
        url: page.url,
        message: 'Heading hierarchy should start with H1',
        data: { firstHeading: `H${headings[0].level}`, text: headings[0].text },
      });
    }

    // Check for jumps in hierarchy (e.g., H1 -> H3)
    for (let i = 1; i < headings.length; i++) {
      const prevLevel = headings[i - 1].level;
      const currLevel = headings[i].level;

      if (currLevel > prevLevel + 1) {
        issues.push({
          ruleId: `${this.ruleId}:hierarchy-jump`,
          severity: 'warning',
          url: page.url,
          message: `Heading hierarchy jump detected: H${prevLevel} -> H${currLevel}`,
          data: {
            previousHeading: `H${prevLevel}: ${headings[i - 1].text}`,
            currentHeading: `H${currLevel}: ${headings[i].text}`,
          },
        });
      }
    }

    return issues;
  }

  private checkAltText(page: CrawledPage, $: cheerio.CheerioAPI): AuditIssue[] {
    const issues: AuditIssue[] = [];
    const images = $('img');
    let missingAltCount = 0;
    const missingAltImages: string[] = [];

    images.each((_, el) => {
      const src = $(el).attr('src') || '';
      const alt = $(el).attr('alt')?.trim() || '';

      if (!alt) {
        missingAltCount++;
        missingAltImages.push(src);
      }
    });

    const totalImages = images.length;
    if (totalImages === 0) {
      return issues;
    }

    const missingAltPercent = Math.round((missingAltCount / totalImages) * 100);

    if (missingAltCount > 0) {
      issues.push({
        ruleId: `${this.ruleId}:missing-alt-text`,
        severity: 'warning',
        url: page.url,
        message: `${missingAltCount} image(s) missing alt text (${missingAltPercent}% of ${totalImages} images)`,
        data: {
          missingCount: missingAltCount,
          totalImages,
          missingPercent: missingAltPercent,
          samples: missingAltImages.slice(0, 5),
        },
      });
    }

    return issues;
  }

  private checkCanonical(page: CrawledPage, $: cheerio.CheerioAPI): AuditIssue[] {
    const issues: AuditIssue[] = [];
    const canonicalLink = $('head link[rel="canonical"]').attr('href')?.trim();

    if (!canonicalLink) {
      issues.push({
        ruleId: `${this.ruleId}:missing-canonical`,
        severity: 'info',
        url: page.url,
        message: 'Canonical tag is missing',
        data: { field: 'canonical' },
      });
      return issues;
    }

    // Check if canonical points to itself
    if (!this.urlsAreEqual(canonicalLink, page.url)) {
      // If canonical points to different URL, it's ok (might be intentional)
      // Just log it as info
      issues.push({
        ruleId: `${this.ruleId}:canonical-non-self`,
        severity: 'info',
        url: page.url,
        message: 'Canonical tag points to a different URL',
        data: { canonical: canonicalLink, pageUrl: page.url },
      });
    }

    return issues;
  }

  // Helper methods

  private findDuplicateTitles(siteContext: SiteContext, title: string): string[] {
    return siteContext.pages
      .filter((page) => {
        const pageTitle = cheerio.load(page.html)('head title').text().trim();
        return pageTitle === title;
      })
      .map((page) => page.url);
  }

  private findDuplicateDescriptions(siteContext: SiteContext, description: string): string[] {
    return siteContext.pages
      .filter((page) => {
        const pageDesc = cheerio
          .load(page.html)('head meta[name="description"]')
          .attr('content')
          ?.trim();
        return pageDesc === description;
      })
      .map((page) => page.url);
  }

  private isSimilarText(text1: string, text2: string): boolean {
    // Simple similarity check - if one contains the other
    const t1 = text1.toLowerCase();
    const t2 = text2.toLowerCase();
    return t1 === t2 || t1.includes(t2) || t2.includes(t1);
  }

  private urlsAreEqual(url1: string, url2: string): boolean {
    try {
      const normalized1 = new URL(url1).href;
      const normalized2 = new URL(url2).href;
      return normalized1 === normalized2;
    } catch {
      return url1 === url2;
    }
  }
}
