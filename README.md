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

### Technical Checker (✅ Complete)

Analyzes crawl and HTTP health signals:

- ❌ 404 Not Found
- ❌ 5xx server errors
- ⚠️ Redirect responses
- ❌ Empty HTML responses
- ⚠️ Empty body content on HTML pages
- ⚠️ Broken internal links

### Internal Linking Checker (✅ Complete)

Analyzes site structure and crawl depth:

- ⚠️ Orphan pages
- ℹ️ Pages that are too deep from the homepage

### Content Quality Checker (✅ Complete)

Analyzes content strength and repetition:

- ⚠️ Thin content
- ⚠️ Keyword stuffing
- ℹ️ Low vocabulary diversity
- ℹ️ Repetitive phrases

### Performance Checker (✅ Complete)

Analyzes performance-oriented crawl signals available from HTML:

- ℹ️ Large HTML payloads
- ℹ️ High request count
- ℹ️ Missing image dimensions
- ℹ️ Missing lazy loading
- ⚠️ Oversized image sources

### Report Export (✅ Complete)

Exports audit data directly from the API and UI:

- JSON full report download
- CSV issue export
- CSV summary export

## 🏗️ Architecture

```
src/
├── types/
│   └── index.ts              # Core interfaces (AuditIssue, Checker, CrawledPage, SiteContext)
├── checkers/
│   ├── on-page.checker.ts    # On-page SEO checks
│   ├── technical.checker.ts  # Technical SEO checks
│   ├── internal-linking.checker.ts
│   ├── content-quality.checker.ts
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

### Completed Phases

1. **Audit Comparison**
   - Run-to-run regression tracking
   - New vs resolved issues
   - Score trend history

2. **Production Hardening**
   - Health checks
   - Structured logging
   - Queue/worker split for large sites

3. **Execution Model**
   - Queue-backed audit creation
   - Dedicated worker process
   - `202 Accepted` API responses

All core phases are now implemented in the repository.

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
