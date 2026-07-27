/**
 * Unit tests for Performance Checker
 */

import { PerformanceChecker } from './performance.checker';
import { CrawledPage, SiteContext } from '../types';

describe('PerformanceChecker', () => {
  let checker: PerformanceChecker;
  let mockPage: CrawledPage;
  let mockSiteContext: SiteContext;

  beforeEach(() => {
    checker = new PerformanceChecker();
    mockPage = {
      url: 'https://example.com/page',
      statusCode: 200,
      html: '<html><body><p>Sample content</p></body></html>',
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

  it('should detect large HTML payloads', () => {
    mockPage.html = `<html><body>${'x'.repeat(210_000)}</body></html>`;

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'performance:large-html',
        severity: 'info',
      }),
    );
  });

  it('should detect very large HTML payloads as warning', () => {
    mockPage.html = `<html><body>${'x'.repeat(510_000)}</body></html>`;

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'performance:large-html',
        severity: 'warning',
      }),
    );
  });

  it('should detect high request counts', () => {
    const scripts = new Array(30).fill('<script src="/app.js"></script>').join('');
    const stylesheets = new Array(15).fill('<link rel="stylesheet" href="/app.css">').join('');
    const images = new Array(10).fill('<img src="/image.jpg" alt="img">').join('');
    mockPage.html = `<html><head>${scripts}${stylesheets}</head><body>${images}</body></html>`;

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'performance:high-request-count',
        severity: 'info',
      }),
    );
  });

  it('should detect missing image dimensions', () => {
    mockPage.html = `
      <html><body>
        <img src="/img1.jpg">
        <img src="/img2.jpg" width="100" height="100">
      </body></html>
    `;

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'performance:missing-image-dimensions',
        severity: 'info',
        data: expect.objectContaining({
          missingDimensions: 1,
        }),
      }),
    );
  });

  it('should detect missing lazy loading on images', () => {
    mockPage.html = `
      <html><body>
        <img src="/img1.jpg" width="100" height="100">
        <img src="/img2.jpg" loading="lazy" width="100" height="100">
      </body></html>
    `;

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'performance:missing-lazy-loading',
        severity: 'info',
        data: expect.objectContaining({
          missingLazyLoading: 1,
        }),
      }),
    );
  });

  it('should detect oversized image sources', () => {
    mockPage.html = `
      <html><body>
        <img src="data:image/png;base64,${'a'.repeat(300)}" width="100" height="100">
      </body></html>
    `;

    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'performance:oversized-image-src',
        severity: 'warning',
      }),
    );
  });

  it('should ignore non-html responses', () => {
    mockPage.headers['content-type'] = 'application/pdf';
    const issues = checker.check(mockPage, mockSiteContext);

    expect(issues).toEqual([]);
  });
});
