# SEO Audit Tool

A modular SEO audit framework based on Seobility standards, built with Node.js/TypeScript.

## 🎯 Overview

This tool implements a **pluggable checker architecture** where each SEO rule is a standalone module. It's designed to:
- Crawl HTML pages and extract metadata
- Run independent audits across multiple SEO dimensions
- Generate detailed audit reports with severity levels
- Support site-wide analysis (finding duplicates, click depth, orphan pages)

## 📦 Current Implementation

### On-Page Checker (✅ Complete)

Analyzes individual page SEO factors:

- **Meta Title**
  - ❌ Missing title
  - ⚠️ Too short (<30 chars)
  - ⚠️ Too long (>70 chars)
  - ⚠️ Duplicate titles across site

- **Meta Description**
  - ❌ Missing description
  - ⚠️ Too short (<120 chars)
  - ⚠️ Too long (>180 chars)
  - ⚠️ Duplicate descriptions

- **H1 Heading**
  - ❌ Missing H1
  - ❌ Multiple H1 tags
  - ℹ️ H1 identical to title

- **Heading Hierarchy**
  - ⚠️ Doesn't start with H1
  - ⚠️ Hierarchy jumps (e.g., H1 → H3)

- **Alt Text**
  - ⚠️ Missing alt text on images
  - 📊 Calculates missing percentage

- **Canonical Tag**
  - ℹ️ Missing canonical
  - ℹ️ Canonical points to different URL

## 🏗️ Architecture

```
src/
├── types/
│   └── index.ts              # Core interfaces (AuditIssue, Checker, CrawledPage, SiteContext)
├── checkers/
│   ├── on-page.checker.ts    # On-page SEO checks
│   └── on-page.checker.spec.ts
├── services/
│   ├── audit.service.ts      # Orchestrates all checkers
│   └── audit.service.spec.ts
└── index.ts                  # Entry point & example usage
```

### Core Types

```typescript
interface AuditIssue {
  ruleId: string;              // 'on-page:missing-title'
  severity: 'error' | 'warning' | 'info';
  url: string;
  message: string;
  data?: Record<string, any>;  // Extra context
}

interface CrawledPage {
  url: string;
  statusCode: number;
  html: string;                // Raw HTML to analyze
  headers: Record<string, string>;
  crawledAt: Date;
}

interface SiteContext {
  baseUrl: string;
  pages: CrawledPage[];        // All crawled pages
  allUrls: Set<string>;
  internalLinks: Map<string, Set<string>>;  // For link analysis
}

interface Checker {
  ruleId: string;
  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[];
}
```

## 🚀 Usage

### Basic Example

```typescript
import { OnPageChecker } from './checkers/on-page.checker';
import { AuditService } from './services/audit.service';
import { CrawledPage, SiteContext } from './types';

// Prepare crawled data
const page: CrawledPage = {
  url: 'https://example.com/page',
  statusCode: 200,
  html: '<html>...</html>',
  headers: {},
  crawledAt: new Date(),
};

const siteContext: SiteContext = {
  baseUrl: 'https://example.com',
  pages: [page],
  allUrls: new Set(['https://example.com/page']),
  internalLinks: new Map(),
};

// Run audit
const auditService = new AuditService();
auditService.registerChecker(new OnPageChecker());
const result = await auditService.audit(siteContext);

// Results
console.log(result.summary); // { errors: 2, warnings: 1, info: 0 }
console.log(result.issues); // Array of AuditIssue[]
```

## 📊 Audit Result Format

```typescript
interface AuditResult {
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
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Watch mode
npm test -- --watch
```

All tests use Jest. Current coverage:
- ✅ 31 tests passing
- ✅ On-page checker: 20 tests
- ✅ Audit service: 6 tests

## 🔧 Development

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Output: dist/
```

## 📋 Roadmap

### Next Checkers (In Order of Priority)

1. **Technical Checker**
   - Status codes (404, 500, redirect chains)
   - Robots.txt validation
   - Sitemap.xml validation
   - Duplicate content detection (hash-based)
   - Broken links (internal + external)
   - WWW vs non-WWW consistency

2. **Internal Linking Checker**
   - Click depth from homepage (BFS algorithm)
   - Orphan pages detection
   - Link distribution analysis

3. **Content Quality Checker**
   - Word count (thin content detection)
   - Keyword density
   - TF-IDF analysis (English)
   - Vocabulary diversity

4. **Performance Checker**
   - Core Web Vitals (LCP, CLS, INP)
   - Page size & request count
   - Image optimization

## 🛠️ Integration with Crawler

Once you have crawled HTML pages with Playwright:

```typescript
// After crawling with playwright
const crawledPages: CrawledPage[] = pages.map(p => ({
  url: p.url,
  statusCode: p.statusCode,
  html: p.htmlContent,  // From playwright
  headers: p.headers,
  crawledAt: new Date(),
}));

// Build SiteContext
const siteContext: SiteContext = {
  baseUrl: baseUrl,
  pages: crawledPages,
  allUrls: new Set(crawledPages.map(p => p.url)),
  internalLinks: buildLinkGraph(crawledPages), // Build from <a> tags
};

// Run all checkers
const auditService = new AuditService();
auditService.registerChecker(new OnPageChecker());
// ... register other checkers
const result = await auditService.audit(siteContext);

// Save to Postgres
await db.auditIssues.insertMany(result.issues);
```

## 📝 Notes

- Uses **cheerio** for HTML parsing (lightweight, no browser needed)
- All checker errors are caught gracefully (won't crash the audit)
- Issues are sorted by severity (errors → warnings → info)
- Extensible: Add new checkers by implementing the `Checker` interface

## 📄 License

MIT
