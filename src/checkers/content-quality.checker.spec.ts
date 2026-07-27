/**
 * Unit tests for Content Quality Checker
 */

import { ContentQualityChecker } from './content-quality.checker';
import { CrawledPage, SiteContext } from '../types';

describe('ContentQualityChecker', () => {
  let checker: ContentQualityChecker;
  let mockPage: CrawledPage;
  let mockSiteContext: SiteContext;

  beforeEach(() => {
    checker = new ContentQualityChecker();
    mockPage = {
      url: 'https://example.com/page',
      statusCode: 200,
      html: '<html><body><p>Some sample content for testing.</p></body></html>',
      headers: {
        'content-type': 'text/html; charset=utf-8',
      },
      crawledAt: new Date(),
    };
    mockSiteContext = {
      baseUrl: 'https://example.com',
      pages: [mockPage],
      allUrls: new Set(['https://example.com/page']),
      internalLinks: new Map(),
    };
  });

  it('should detect thin content', () => {
    mockPage.html = '<html><body><p>Short text only.</p></body></html>';

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'content-quality:thin-content',
        severity: 'warning',
        data: expect.objectContaining({
          wordCount: 3,
        }),
      }),
    );
  });

  it('should detect keyword stuffing', () => {
    mockPage.html = `
      <html><body>
        <p>seo seo seo seo seo seo seo seo seo seo seo seo seo seo seo seo seo seo seo seo</p>
        <p>Unique supporting text appears here.</p>
      </body></html>
    `;

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'content-quality:keyword-stuffing',
        severity: 'warning',
      }),
    );
  });

  it('should detect low vocabulary diversity', () => {
    mockPage.html = `
      <html><body>
        <p>repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat repeat</p>
      </body></html>
    `;

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'content-quality:low-vocabulary-diversity',
        severity: 'info',
      }),
    );
  });

  it('should detect repetitive phrases', () => {
    mockPage.html = `
      <html><body>
        <p>best seo audit tool best seo audit tool best seo audit tool best seo audit tool</p>
        <p>best seo audit tool best seo audit tool</p>
      </body></html>
    `;

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'content-quality:repetitive-phrase',
        severity: 'info',
      }),
    );
  });

  it('should not report issues for strong content', () => {
    const words = new Array(320).fill('unique').map((word, index) => `${word}${index}`).join(' ');
    mockPage.html = `<html><body><p>${words}</p></body></html>`;

    const issues = checker.check(mockPage, mockSiteContext);
    expect(issues).toEqual([]);
  });

  it('should ignore non-html responses', () => {
    mockPage.headers['content-type'] = 'application/pdf';
    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toEqual([]);
  });
});
