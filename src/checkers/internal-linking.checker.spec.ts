/**
 * Unit tests for Internal Linking Checker
 */

import { InternalLinkingChecker } from './internal-linking.checker';
import { CrawledPage, SiteContext } from '../types';

describe('InternalLinkingChecker', () => {
  let checker: InternalLinkingChecker;
  let homepage: CrawledPage;
  let page: CrawledPage;
  let deepPage: CrawledPage;
  let mockSiteContext: SiteContext;

  beforeEach(() => {
    checker = new InternalLinkingChecker();
    homepage = {
      url: 'https://example.com',
      statusCode: 200,
      html: '<html><body><a href="/page">Page</a></body></html>',
      headers: {},
      crawledAt: new Date(),
    };
    page = {
      url: 'https://example.com/page',
      statusCode: 200,
      html: '<html><body><a href="/deep">Deep</a></body></html>',
      headers: {},
      crawledAt: new Date(),
    };
    deepPage = {
      url: 'https://example.com/deep',
      statusCode: 200,
      html: '<html><body><p>Deep content</p></body></html>',
      headers: {},
      crawledAt: new Date(),
    };
    mockSiteContext = {
      baseUrl: homepage.url,
      pages: [homepage, page, deepPage],
      allUrls: new Set([homepage.url, page.url, deepPage.url]),
      internalLinks: new Map([
        [homepage.url, new Set([page.url])],
        [page.url, new Set([deepPage.url])],
        [deepPage.url, new Set()],
      ]),
    };
  });

  it('should not flag the homepage as orphaned', () => {
    const issues = checker.check(homepage, mockSiteContext);
    const orphanIssues = issues.filter((issue) => issue.ruleId === 'internal-linking:orphan-page');

    expect(orphanIssues).toHaveLength(0);
  });

  it('should detect orphan pages', () => {
    mockSiteContext.internalLinks = new Map([
      [homepage.url, new Set([page.url])],
      [page.url, new Set()],
      [deepPage.url, new Set()],
    ]);

    const issues = checker.check(deepPage, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'internal-linking:orphan-page',
        severity: 'warning',
      }),
    );
  });

  it('should detect pages that are too deep', () => {
    const level4Page: CrawledPage = {
      url: 'https://example.com/level-4',
      statusCode: 200,
      html: '<html><body><p>Level 4</p></body></html>',
      headers: {},
      crawledAt: new Date(),
    };
    const level5Page: CrawledPage = {
      url: 'https://example.com/level-5',
      statusCode: 200,
      html: '<html><body><p>Level 5</p></body></html>',
      headers: {},
      crawledAt: new Date(),
    };

    mockSiteContext.pages.push(level4Page);
    mockSiteContext.pages.push(level5Page);
    mockSiteContext.allUrls.add(level4Page.url);
    mockSiteContext.allUrls.add(level5Page.url);
    mockSiteContext.internalLinks.set(deepPage.url, new Set([level4Page.url]));
    mockSiteContext.internalLinks.set(level4Page.url, new Set([level5Page.url]));
    mockSiteContext.internalLinks.set(level5Page.url, new Set());

    const issues = checker.check(level5Page, mockSiteContext);

    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'internal-linking:deep-page',
        severity: 'info',
        data: expect.objectContaining({
          depth: 4,
        }),
      }),
    );
  });

  it('should allow shallow pages without issues', () => {
    const issues = checker.check(page, mockSiteContext);
    expect(issues).toEqual([]);
  });
});
