# Extending Checkers

Guide for adding new SEO audit checkers to the framework.

## Quick Start

A checker is a class implementing the `Checker` interface:

```typescript
import { Checker, AuditIssue, CrawledPage, SiteContext } from '../types';

export class MyCustomChecker implements Checker {
  ruleId = 'my-custom-rule';

  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];
    
    // Your audit logic here
    if (somethingWrong) {
      issues.push({
        ruleId: `${this.ruleId}:specific-issue`,
        severity: 'warning',
        url: page.url,
        message: 'Description of the issue',
        data: { /* optional extra info */ },
      });
    }
    
    return issues;
  }
}
```

Then register it:

```typescript
const auditService = new AuditService();
auditService.registerChecker(new MyCustomChecker());
const result = await auditService.audit(siteContext);
```

## Pattern Examples

### 1. Single-Page Analysis (No Site Context Needed)

Example: Check Open Graph tags

```typescript
export class OpenGraphChecker implements Checker {
  ruleId = 'open-graph';

  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];
    const $ = cheerio.load(page.html);

    // Check og:title
    const ogTitle = $('meta[property="og:title"]').attr('content');
    if (!ogTitle) {
      issues.push({
        ruleId: `${this.ruleId}:missing-og-title`,
        severity: 'info',
        url: page.url,
        message: 'Open Graph title (og:title) is missing',
      });
    }

    // Check og:image
    const ogImage = $('meta[property="og:image"]').attr('content');
    if (!ogImage) {
      issues.push({
        ruleId: `${this.ruleId}:missing-og-image`,
        severity: 'info',
        url: page.url,
        message: 'Open Graph image (og:image) is missing',
      });
    }

    return issues;
  }
}
```

### 2. Site-Wide Analysis (Needs SiteContext)

Example: Find orphan pages

```typescript
export class OrphanPageChecker implements Checker {
  ruleId = 'internal-linking';

  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];

    // Get all pages that link to this page
    const incomingLinks = Array.from(siteContext.internalLinks.values()).filter(
      (targets) => targets.has(page.url),
    );

    const isOrphan = 
      incomingLinks.length === 0 && 
      page.url !== siteContext.baseUrl; // Homepage can have 0 incoming

    if (isOrphan) {
      issues.push({
        ruleId: `${this.ruleId}:orphan-page`,
        severity: 'warning',
        url: page.url,
        message: 'This page has no internal links pointing to it',
        data: { 
          recommendation: 'Add internal links from other pages or remove page if not needed'
        },
      });
    }

    return issues;
  }
}
```

### 3. Comparison Across Pages

Example: Check for thin content

```typescript
export class ContentQualityChecker implements Checker {
  ruleId = 'content-quality';

  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];
    const $ = cheerio.load(page.html);

    // Get main content word count
    const bodyText = $('body').text();
    const wordCount = bodyText.split(/\s+/).filter(w => w).length;

    // Compare with average of similar pages
    const avgWords = this.getAverageWordCount(siteContext);

    if (wordCount < 300) {
      issues.push({
        ruleId: `${this.ruleId}:thin-content`,
        severity: 'warning',
        url: page.url,
        message: `Content is too thin (${wordCount} words). Recommended: 300+ words.`,
        data: { 
          wordCount,
          averageSiteWords: avgWords,
          recommendation: 'Add more content to provide value to users'
        },
      });
    }

    return issues;
  }

  private getAverageWordCount(siteContext: SiteContext): number {
    const counts = siteContext.pages.map(p => {
      const $ = cheerio.load(p.html);
      const text = $('body').text();
      return text.split(/\s+/).filter(w => w).length;
    });

    return Math.round(counts.reduce((a, b) => a + b, 0) / counts.length);
  }
}
```

### 4. Status Code & HTTP Checks

Example: Check for redirect issues

```typescript
export class TechnicalChecker implements Checker {
  ruleId = 'technical';

  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];

    // Check for 404s
    if (page.statusCode === 404) {
      issues.push({
        ruleId: `${this.ruleId}:not-found`,
        severity: 'error',
        url: page.url,
        message: 'Page returns 404 Not Found',
        data: { statusCode: 404 },
      });
      return issues; // No point checking further
    }

    // Check for 500s
    if (page.statusCode >= 500) {
      issues.push({
        ruleId: `${this.ruleId}:server-error`,
        severity: 'error',
        url: page.url,
        message: `Server error (${page.statusCode})`,
        data: { statusCode: page.statusCode },
      });
    }

    // Check for redirect chains (if you track them)
    if (page.headers['x-redirect-chain']?.length > 2) {
      issues.push({
        ruleId: `${this.ruleId}:redirect-chain`,
        severity: 'warning',
        url: page.url,
        message: 'Long redirect chain detected',
        data: { chain: page.headers['x-redirect-chain'] },
      });
    }

    return issues;
  }
}
```

## Best Practices

### 1. Use Consistent Rule IDs

```typescript
// ✅ Good: Hierarchical, clear scope
ruleId: `${this.ruleId}:specific-issue`;
// Format: category:specific-check

// Examples:
// on-page:missing-h1
// technical:redirect-chain
// internal-linking:orphan-page
```

### 2. Set Appropriate Severity

- **error**: Blocks indexing or major SEO issue (missing H1, 404, redirect loop)
- **warning**: Suboptimal but doesn't block indexing (title too long, missing alt on 1 image)
- **info**: Informational, nice-to-have (canonical non-self, duplicate title might be intentional)

### 3. Include Data for Context

```typescript
// ✅ Good: Extra context for dashboard/reporting
data: {
  currentValue: 28,
  recommendedMin: 50,
  recommendedMax: 60,
  title: 'Actual title text'
}

// Used for: filtering, grouping, detailed reports
```

### 4. Handle Edge Cases

```typescript
export class MyChecker implements Checker {
  check(page: CrawledPage, siteContext: SiteContext): AuditIssue[] {
    const issues: AuditIssue[] = [];
    
    try {
      const $ = cheerio.load(page.html);
      
      // Handle empty HTML
      if (!page.html?.trim()) {
        return [{
          ruleId: `${this.ruleId}:empty-response`,
          severity: 'error',
          url: page.url,
          message: 'Page returned empty HTML',
        }];
      }

      // Handle non-HTML responses
      if (!page.headers['content-type']?.includes('text/html')) {
        return []; // Skip PDF, images, etc.
      }

      // Your logic here
      
    } catch (error) {
      // Let AuditService catch and log
      throw error;
    }

    return issues;
  }
}
```

### 5. Performance Considerations

For site-wide analysis, watch memory usage with large sites:

```typescript
// ❌ Bad: Loads entire site into memory at once
const allTitles = siteContext.pages.map(p => extractTitle(p));
const duplicates = allTitles.filter(/* complex logic */);

// ✅ Good: Lazy evaluation for large datasets
check(page: CrawledPage, siteContext: SiteContext) {
  const currentTitle = extractTitle(page);
  
  // Only check against other pages if needed
  const hasDuplicate = siteContext.pages.some(p => 
    p.url !== page.url && extractTitle(p) === currentTitle
  );
  
  // ...
}
```

## Testing Your Checker

```typescript
import { MyCustomChecker } from './my-custom.checker';
import { CrawledPage, SiteContext } from '../types';

describe('MyCustomChecker', () => {
  let checker: MyCustomChecker;

  beforeEach(() => {
    checker = new MyCustomChecker();
  });

  it('should detect specific issue', () => {
    const page: CrawledPage = {
      url: 'https://example.com',
      statusCode: 200,
      html: '<html>..problematic HTML...</html>',
      headers: {},
      crawledAt: new Date(),
    };

    const siteContext: SiteContext = {
      baseUrl: 'https://example.com',
      pages: [page],
      allUrls: new Set(['https://example.com']),
      internalLinks: new Map(),
    };

    const issues = checker.check(page, siteContext);
    
    expect(issues).toContainEqual(
      expect.objectContaining({
        ruleId: 'my-custom-rule:specific-issue',
        severity: 'warning',
      })
    );
  });
});
```

## Checkers Roadmap

### On-Page (✅ Done)
- Meta Title, Meta Description, H1, Headings, Alt Text, Canonical

### Technical (✅ Done)
- Status codes, empty responses, redirect responses, broken internal links

### Internal Linking (✅ Done)
- Click depth, orphan pages, link distribution analysis

### Content Quality (✅ Done)
- Word count, keyword density, vocabulary diversity, repetitive phrases

### Performance (✅ Done)
- HTML payload size, request count, image dimensions, lazy loading

### Report Export (✅ Done)
- JSON export, CSV issue export, CSV summary export

### Audit Comparison (✅ Done)
- Run-to-run regression tracking, new vs resolved issues, score trend history

### Production Hardening (✅ Done)
- Health checks, structured logging, queue/worker split for large sites

---

Need help? Check `/src/checkers/on-page.checker.ts` for a complete example.
