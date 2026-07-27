/**
 * Unit tests for Audit Service
 */

import { AuditService } from './audit.service';
import { Checker, CrawledPage, SiteContext, AuditIssue } from '../types';

describe('AuditService', () => {
  let auditService: AuditService;

  beforeEach(() => {
    auditService = new AuditService();
  });

  it('should register a single checker', () => {
    const mockChecker: Checker = {
      ruleId: 'mock-rule',
      check: () => [],
    };

    auditService.registerChecker(mockChecker);

    expect(auditService['checkers']).toHaveLength(1);
  });

  it('should register multiple checkers', () => {
    const mockCheckers: Checker[] = [
      { ruleId: 'rule-1', check: () => [] },
      { ruleId: 'rule-2', check: () => [] },
      { ruleId: 'rule-3', check: () => [] },
    ];

    auditService.registerCheckers(mockCheckers);

    expect(auditService['checkers']).toHaveLength(3);
  });

  it('should run all checkers on all pages', async () => {
    const checker1Mock = jest.fn().mockReturnValue([
      {
        ruleId: 'rule-1',
        severity: 'error' as const,
        url: 'https://example.com/page1',
        message: 'Error from checker 1',
      },
    ]);

    const checker2Mock = jest.fn().mockReturnValue([
      {
        ruleId: 'rule-2',
        severity: 'warning' as const,
        url: 'https://example.com/page1',
        message: 'Warning from checker 2',
      },
    ]);

    const mockChecker1: Checker = {
      ruleId: 'rule-1',
      check: checker1Mock,
    };

    const mockChecker2: Checker = {
      ruleId: 'rule-2',
      check: checker2Mock,
    };

    auditService.registerCheckers([mockChecker1, mockChecker2]);

    const page1: CrawledPage = {
      url: 'https://example.com/page1',
      statusCode: 200,
      html: '<html></html>',
      headers: {},
      crawledAt: new Date(),
    };

    const page2: CrawledPage = {
      url: 'https://example.com/page2',
      statusCode: 200,
      html: '<html></html>',
      headers: {},
      crawledAt: new Date(),
    };

    const siteContext: SiteContext = {
      baseUrl: 'https://example.com',
      pages: [page1, page2],
      allUrls: new Set(['https://example.com/page1', 'https://example.com/page2']),
      internalLinks: new Map(),
    };

    const result = await auditService.audit(siteContext);

    // Each checker should be called on each page (2 pages × 2 checkers = 4 calls)
    expect(checker1Mock).toHaveBeenCalledTimes(2);
    expect(checker2Mock).toHaveBeenCalledTimes(2);

    // Total issues should be 4 (2 checkers × 2 pages × 1 issue each)
    expect(result.totalIssues).toBe(4);
  });

  it('should summarize issues by severity', async () => {
    const mockChecker: Checker = {
      ruleId: 'test-rule',
      check: (page) => [
        {
          ruleId: 'test-rule:error',
          severity: 'error',
          url: page.url,
          message: 'An error',
        },
        {
          ruleId: 'test-rule:warning',
          severity: 'warning',
          url: page.url,
          message: 'A warning',
        },
        {
          ruleId: 'test-rule:info',
          severity: 'info',
          url: page.url,
          message: 'Just info',
        },
      ],
    };

    auditService.registerChecker(mockChecker);

    const page: CrawledPage = {
      url: 'https://example.com/page',
      statusCode: 200,
      html: '<html></html>',
      headers: {},
      crawledAt: new Date(),
    };

    const siteContext: SiteContext = {
      baseUrl: 'https://example.com',
      pages: [page],
      allUrls: new Set(['https://example.com/page']),
      internalLinks: new Map(),
    };

    const result = await auditService.audit(siteContext);

    expect(result.summary).toEqual({
      errors: 1,
      warnings: 1,
      info: 1,
    });
    expect(result.totalIssues).toBe(3);
  });

  it('should sort issues by severity (errors first)', async () => {
    const mockChecker: Checker = {
      ruleId: 'test-rule',
      check: () => [
        {
          ruleId: 'test-rule:info',
          severity: 'info',
          url: 'https://example.com',
          message: 'Info',
        },
        {
          ruleId: 'test-rule:error',
          severity: 'error',
          url: 'https://example.com',
          message: 'Error',
        },
        {
          ruleId: 'test-rule:warning',
          severity: 'warning',
          url: 'https://example.com',
          message: 'Warning',
        },
      ],
    };

    auditService.registerChecker(mockChecker);

    const page: CrawledPage = {
      url: 'https://example.com',
      statusCode: 200,
      html: '<html></html>',
      headers: {},
      crawledAt: new Date(),
    };

    const siteContext: SiteContext = {
      baseUrl: 'https://example.com',
      pages: [page],
      allUrls: new Set(['https://example.com']),
      internalLinks: new Map(),
    };

    const result = await auditService.audit(siteContext);

    expect(result.issues[0].severity).toBe('error');
    expect(result.issues[1].severity).toBe('warning');
    expect(result.issues[2].severity).toBe('info');
  });

  it('should handle checker errors gracefully', async () => {
    const errorChecker: Checker = {
      ruleId: 'error-rule',
      check: () => {
        throw new Error('Checker crashed!');
      },
    };

    const workingChecker: Checker = {
      ruleId: 'working-rule',
      check: () => [
        {
          ruleId: 'working-rule:issue',
          severity: 'warning',
          url: 'https://example.com',
          message: 'A warning',
        },
      ],
    };

    auditService.registerCheckers([errorChecker, workingChecker]);

    const page: CrawledPage = {
      url: 'https://example.com',
      statusCode: 200,
      html: '<html></html>',
      headers: {},
      crawledAt: new Date(),
    };

    const siteContext: SiteContext = {
      baseUrl: 'https://example.com',
      pages: [page],
      allUrls: new Set(['https://example.com']),
      internalLinks: new Map(),
    };

    // Should not throw, even though one checker errors
    const result = await auditService.audit(siteContext);

    // Should still have issues from the working checker
    expect(result.totalIssues).toBe(1);
    expect(result.issues[0].ruleId).toBe('working-rule:issue');
  });
});
