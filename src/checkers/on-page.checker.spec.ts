/**
 * Unit tests for On-page Checker
 */

import { OnPageChecker } from './on-page.checker';
import { CrawledPage, SiteContext } from '../types';

describe('OnPageChecker', () => {
  let checker: OnPageChecker;
  let mockPage: CrawledPage;
  let mockSiteContext: SiteContext;

  beforeEach(() => {
    checker = new OnPageChecker();
    mockPage = {
      url: 'https://example.com/page',
      statusCode: 200,
      html: '',
      headers: {},
      crawledAt: new Date(),
    };
    mockSiteContext = {
      baseUrl: 'https://example.com',
      pages: [mockPage],
      allUrls: new Set(['https://example.com/page']),
      internalLinks: new Map(),
    };
  });

  describe('Meta Title Checks', () => {
    it('should detect missing meta title', () => {
      mockPage.html = '<html><head></head><body></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:missing-title',
          severity: 'error',
        }),
      );
    });

    it('should detect title that is too short', () => {
      mockPage.html = '<html><head><title>Hi</title></head><body></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:title-too-short',
          severity: 'warning',
        }),
      );
    });

    it('should detect title that is too long', () => {
      mockPage.html = `<html><head><title>${new Array(80).fill('a').join('')}</title></head><body></body></html>`;
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:title-too-long',
          severity: 'warning',
        }),
      );
    });

    it('should detect duplicate titles', () => {
      const title = 'Test Title';
      mockPage.html = `<html><head><title>${title}</title></head><body></body></html>`;

      const page2: CrawledPage = {
        url: 'https://example.com/page2',
        statusCode: 200,
        html: `<html><head><title>${title}</title></head><body></body></html>`,
        headers: {},
        crawledAt: new Date(),
      };

      mockSiteContext.pages = [mockPage, page2];
      mockSiteContext.allUrls.add('https://example.com/page2');

      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:duplicate-title',
          severity: 'warning',
          data: expect.objectContaining({
            duplicateUrls: expect.arrayContaining([mockPage.url, page2.url]),
          }),
        }),
      );
    });

    it('should accept optimal title length (50-70 chars)', () => {
      const title = new Array(55).fill('a').join(''); // 54 chars
      mockPage.html = `<html><head><title>${title}</title></head><body></body></html>`;
      const issues = checker.check(mockPage, mockSiteContext);

      const titleIssues = issues.filter((i) => i.ruleId.includes('title'));
      expect(titleIssues).toEqual([]);
    });
  });

  describe('Meta Description Checks', () => {
    it('should detect missing meta description', () => {
      mockPage.html = '<html><head><title>Test</title></head><body></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:missing-meta-description',
          severity: 'error',
        }),
      );
    });

    it('should detect meta description that is too short', () => {
      mockPage.html =
        '<html><head><meta name="description" content="Short"></head><body></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:meta-description-too-short',
          severity: 'warning',
        }),
      );
    });

    it('should detect meta description that is too long', () => {
      const longDesc = new Array(200).fill('a').join('');
      mockPage.html = `<html><head><meta name="description" content="${longDesc}"></head><body></body></html>`;
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:meta-description-too-long',
          severity: 'warning',
        }),
      );
    });

    it('should accept optimal description length (150-160 chars)', () => {
      const desc = new Array(155).fill('a').join('');
      mockPage.html = `<html><head><meta name="description" content="${desc}"></head><body></body></html>`;
      const issues = checker.check(mockPage, mockSiteContext);

      const descIssues = issues.filter((i) => i.ruleId.includes('meta-description'));
      expect(descIssues).toEqual([]);
    });

    it('should detect duplicate descriptions', () => {
      const desc = 'This is a unique description for testing';
      mockPage.html = `<html><head><meta name="description" content="${desc}"></head><body></body></html>`;

      const page2: CrawledPage = {
        url: 'https://example.com/page2',
        statusCode: 200,
        html: `<html><head><meta name="description" content="${desc}"></head><body></body></html>`,
        headers: {},
        crawledAt: new Date(),
      };

      mockSiteContext.pages = [mockPage, page2];
      mockSiteContext.allUrls.add('https://example.com/page2');

      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:duplicate-meta-description',
          severity: 'warning',
          data: expect.objectContaining({
            duplicateUrls: expect.arrayContaining([mockPage.url, page2.url]),
          }),
        }),
      );
    });
  });

  describe('H1 Checks', () => {
    it('should detect missing H1', () => {
      mockPage.html = '<html><body><h2>Heading 2</h2></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:missing-h1',
          severity: 'error',
        }),
      );
    });

    it('should detect multiple H1 tags', () => {
      mockPage.html = '<html><body><h1>H1 First</h1><h1>H1 Second</h1></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:multiple-h1',
          severity: 'error',
          data: expect.objectContaining({
            count: 2,
          }),
        }),
      );
    });

    it('should warn when H1 is similar to title', () => {
      mockPage.html =
        '<html><head><title>My Title</title></head><body><h1>My Title</h1></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:h1-same-as-title',
          severity: 'info',
        }),
      );
    });

    it('should accept single valid H1', () => {
      mockPage.html =
        '<html><head><title>Page Title</title></head><body><h1>Page Heading</h1></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      const h1Issues = issues.filter((i) => i.ruleId.includes('h1'));
      expect(h1Issues).toHaveLength(0);
    });
  });

  describe('Heading Hierarchy Checks', () => {
    it('should detect hierarchy not starting with H1', () => {
      mockPage.html = '<html><body><h2>Heading 2</h2><h3>Heading 3</h3></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:hierarchy-not-starting-with-h1',
          severity: 'warning',
        }),
      );
    });

    it('should detect hierarchy jump (H1 to H3)', () => {
      mockPage.html = '<html><body><h1>H1</h1><h3>H3</h3></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:hierarchy-jump',
          severity: 'warning',
        }),
      );
    });

    it('should allow proper hierarchy (H1 -> H2 -> H3)', () => {
      mockPage.html = '<html><body><h1>H1</h1><h2>H2</h2><h3>H3</h3></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      const hierarchyIssues = issues.filter((i) => i.ruleId.includes('hierarchy'));
      expect(hierarchyIssues).toEqual([]);
    });
  });

  describe('Alt Text Checks', () => {
    it('should detect images missing alt text', () => {
      mockPage.html =
        '<html><body><img src="image1.jpg" alt=""><img src="image2.jpg"></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:missing-alt-text',
          severity: 'warning',
          data: expect.objectContaining({
            missingCount: 2,
            totalImages: 2,
          }),
        }),
      );
    });

    it('should calculate missing alt percentage', () => {
      mockPage.html = `<html><body>
        <img src="1.jpg" alt="Image 1">
        <img src="2.jpg">
        <img src="3.jpg">
        <img src="4.jpg" alt="Image 4">
      </body></html>`;
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:missing-alt-text',
          severity: 'warning',
          data: expect.objectContaining({
            missingCount: 2,
            totalImages: 4,
            missingPercent: 50,
          }),
        }),
      );
    });

    it('should not report issues when all images have alt text', () => {
      mockPage.html =
        '<html><body><img src="image1.jpg" alt="Image 1"><img src="image2.jpg" alt="Image 2"></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      const altIssues = issues.filter((i) => i.ruleId.includes('alt-text'));
      expect(altIssues).toEqual([]);
    });

    it('should not report issues when page has no images', () => {
      mockPage.html = '<html><body><p>No images here</p></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      const altIssues = issues.filter((i) => i.ruleId.includes('alt-text'));
      expect(altIssues).toEqual([]);
    });
  });

  describe('Canonical Tag Checks', () => {
    it('should detect missing canonical tag', () => {
      mockPage.html = '<html><head><title>Test</title></head><body></body></html>';
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:missing-canonical',
          severity: 'info',
        }),
      );
    });

    it('should info when canonical is present', () => {
      mockPage.html = `<html><head><link rel="canonical" href="https://example.com/page"></head><body></body></html>`;
      const issues = checker.check(mockPage, mockSiteContext);

      const canonicalIssues = issues.filter((i) => i.ruleId.includes('canonical'));
      expect(canonicalIssues).toEqual([]);
    });

    it('should info when canonical points to different URL', () => {
      mockPage.html = `<html><head><link rel="canonical" href="https://example.com/canonical-page"></head><body></body></html>`;
      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues).toContainEqual(
        expect.objectContaining({
          ruleId: 'on-page:canonical-non-self',
          severity: 'info',
        }),
      );
    });
  });

  describe('Integration', () => {
    it('should return multiple issues for a page with many problems', () => {
      mockPage.html = `<html>
        <head>
          <title>Short</title>
        </head>
        <body>
          <h2>No H1 here</h2>
          <img src="image1.jpg">
          <img src="image2.jpg">
        </body>
      </html>`;

      const issues = checker.check(mockPage, mockSiteContext);

      expect(issues.length).toBeGreaterThan(0);
      expect(issues.map((i) => i.ruleId)).toContain('on-page:missing-meta-description');
      expect(issues.map((i) => i.ruleId)).toContain('on-page:title-too-short');
      expect(issues.map((i) => i.ruleId)).toContain('on-page:missing-h1');
      expect(issues.map((i) => i.ruleId)).toContain('on-page:missing-alt-text');
    });
  });
});
