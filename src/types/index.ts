/**
 * Core types for SEO Audit Tool
 */

export type AuditSeverity = 'error' | 'warning' | 'info';

export interface AuditIssue {
  ruleId: string;
  severity: AuditSeverity;
  url: string;
  message: string;
  data?: Record<string, any>;
}

export interface CrawledPage {
  url: string;
  statusCode: number;
  html: string;
  headers: Record<string, string>;
  title?: string;
  metaDescription?: string;
  canonical?: string;
  h1Elements?: string[];
  headings?: Array<{ tag: string; text: string }>;
  images?: Array<{ src: string; alt?: string }>;
  links?: Array<{ href: string; isInternal: boolean }>;
  crawledAt: Date;
}

export interface SiteContext {
  baseUrl: string;
  pages: CrawledPage[];
  allUrls: Set<string>;
  internalLinks: Map<string, Set<string>>; // url -> Set of urls it links to
}

export interface Checker {
  ruleId: string;
  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[];
}

export interface AuditResult {
  siteUrl: string;
  totalPages: number;
  totalIssues: number;
  issues: AuditIssue[];
  summary: {
    errors: number;
    warnings: number;
    info: number;
  };
  generatedAt: Date;
}
