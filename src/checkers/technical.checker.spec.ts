/**
 * Unit tests for Technical Checker
 */

import { TechnicalChecker } from './technical.checker';
import { CrawledPage, SiteContext } from '../types';

describe('TechnicalChecker', () => {
  let checker: TechnicalChecker;
  let mockPage: CrawledPage;
  let mockSiteContext: SiteContext;

  beforeEach(() => {
    checker = new TechnicalChecker();
    mockPage = {
      url: 'https://example.com/page',
      statusCode: 200,
      html: '<html><body><p>Content</p></body></html>',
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

  it('should detect 404 pages', () => {
    mockPage.statusCode = 404;
    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'technical:not-found',
        severity: 'error',
      }),
    );
  });

  it('should detect server errors', () => {
    mockPage.statusCode = 500;
    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'technical:server-error',
        severity: 'error',
      }),
    );
  });

  it('should warn on redirect responses', () => {
    mockPage.statusCode = 301;
    mockPage.headers.location = 'https://example.com/new-page';
    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'technical:redirect',
        severity: 'warning',
      }),
    );
  });

  it('should detect fetch failures', () => {
    mockPage.statusCode = 0;
    mockPage.html = '';
    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'technical:fetch-failed',
        severity: 'error',
      }),
    );
  });

  it('should detect empty html responses', () => {
    mockPage.html = '';
    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'technical:empty-response',
        severity: 'error',
      }),
    );
  });

  it('should warn when body content is empty', () => {
    mockPage.html = '<html><body>   </body></html>';
    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'technical:empty-body-content',
        severity: 'warning',
      }),
    );
  });

  it('should detect broken internal links', () => {
    mockPage.html = '<html><body><a href="/missing-page">Broken link</a></body></html>';
    mockSiteContext.internalLinks = new Map([
      [mockPage.url, new Set(['https://example.com/missing-page'])],
    ]);

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'technical:broken-internal-link',
        severity: 'warning',
        data: expect.objectContaining({
          brokenUrls: expect.arrayContaining(['https://example.com/missing-page']),
        }),
      }),
    );
  });

  it('should ignore external links in broken link detection', () => {
    mockSiteContext.internalLinks = new Map([
      [mockPage.url, new Set(['https://external.com/page'])],
    ]);

    const issues = checker.check(mockPage, mockSiteContext);
    const linkIssues = issues.filter((issue) => issue.ruleId === 'technical:broken-internal-link');

    expect(linkIssues).toHaveLength(0);
  });
});
