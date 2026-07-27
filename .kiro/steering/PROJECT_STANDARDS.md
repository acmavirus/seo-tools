# SEO Audit Tool - Project Standards

## Quy tắc Dự án

### Stack Công nghệ
- **Language**: TypeScript 5.0
- **Runtime**: Node.js 18+
- **Framework**: NestJS (future HTTP layer)
- **Testing**: Jest + ts-jest
- **HTML Parsing**: Cheerio
- **Database**: PostgreSQL (future)
- **Queue**: BullMQ + Redis (future)

### Cấu trúc Thư mục
```
src/
├── types/              # TypeScript interfaces
├── checkers/           # SEO checker implementations
├── services/           # Business logic & orchestration
├── utils/              # Utility functions (future)
└── index.ts            # Entry point

docs/
├── DATABASE_SCHEMA.md
├── EXTENDING_CHECKERS.md
└── README.md

tests/                  # Integration tests (future)
```

### Naming Conventions

#### Files
- **Checker**: `{domain}.checker.ts` (e.g., `on-page.checker.ts`)
- **Service**: `{domain}.service.ts` (e.g., `audit.service.ts`)
- **Tests**: `{file}.spec.ts`
- **Utilities**: `{function}.util.ts`
- **Types**: `{domain}.types.ts` or centralized `types/index.ts`

#### Classes
- **Checker**: `{Domain}Checker` (e.g., `OnPageChecker`)
- **Service**: `{Domain}Service` (e.g., `AuditService`)

#### Interfaces
- **Input**: `{Domain}Input`, `{Domain}Options`
- **Output**: `{Domain}Result`, `{Domain}Response`
- **Data**: Keep current names (e.g., `AuditIssue`, `CrawledPage`)

#### Methods
- Checker method: `check()` — returns `AuditIssue[]`
- Service method: `audit()` — main operation
- Helper methods: camelCase with descriptive names (e.g., `findDuplicates()`)

### Code Style

#### TypeScript
```typescript
// ✅ Do
interface Checker {
  ruleId: string;
  check(page: CrawledPage, context: SiteContext): AuditIssue[];
}

// ❌ Don't
const checkPage = (p: any, c: any): any => {};
```

#### Error Handling
```typescript
// ✅ Do: Try-catch with meaningful errors
try {
  const $ = cheerio.load(page.html);
  // logic
} catch (error) {
  console.error(`Error in ${this.ruleId} on ${page.url}:`, error);
  throw error; // Let AuditService handle
}

// ❌ Don't: Silent failures
try { /* ... */ } catch (e) { }
```

#### Comments
```typescript
// ✅ Do: Explain WHY, not WHAT
// Uses BFS to find orphan pages (pages with no incoming internal links)
const orphans = findOrphans(graph);

// ❌ Don't: State the obvious
// Loop through pages
for (const page of pages) { }
```

### Testing Standards

#### Unit Tests (Checker)
```typescript
describe('OnPageChecker', () => {
  let checker: OnPageChecker;
  let mockPage: CrawledPage;
  let mockContext: SiteContext;

  beforeEach(() => {
    checker = new OnPageChecker();
    // Setup mocks
  });

  describe('Group Name', () => {
    it('should detect specific issue', () => {
      // Arrange, Act, Assert
    });
  });
});
```

#### Integration Tests (Service)
```typescript
describe('AuditService', () => {
  it('should run all registered checkers', async () => {
    // Test orchestration across multiple checkers
  });
});
```

### Issue Severity

- **error** — Blocks indexing (missing H1, 404, redirect loop)
- **warning** — Suboptimal but functional (title too long, missing alt)
- **info** — Nice-to-have (canonical non-self, duplicate intentional)

### Rule ID Format

```
{domain}:{specific-check}

Examples:
- on-page:missing-title
- on-page:duplicate-meta-description
- technical:broken-link
- internal-linking:orphan-page
- performance:large-image
```

### Data Structure Standards

Every `AuditIssue` must have:
```typescript
{
  ruleId: string;              // Required
  severity: 'error' | 'warning' | 'info';  // Required
  url: string;                 // Required
  message: string;             // Required
  data?: Record<string, any>;  // Optional context
}
```

### Performance Guidelines

- Single page analysis: <10ms
- 100 pages: <1s
- Memory per 100 pages: <5MB
- No unnecessary DOM re-parsing
- Cache cheerio instances if needed

### Dependencies

#### Allowed (Vetted)
- cheerio (HTML parsing)
- axios (HTTP requests)
- jest (testing)
- typescript (compilation)

#### Evaluate before adding
- Large: lodash, moment (use native alternatives)
- Cryptic: obscure packages from unknown authors
- Similar to existing: redundant functionality

#### Not Allowed
- Python/external services without strong justification
- Microservices for simple logic

### Git Workflow

1. Feature branches: `feature/checker-name` or `fix/issue-name`
2. Commit messages: `type: description`
   - `feat: add technical checker`
   - `fix: handle empty HTML gracefully`
   - `docs: update API guide`
   - `test: add orphan page tests`
3. Pull requests: Require tests + documentation

### Documentation Standards

#### README for Each Module
```markdown
# {Module Name}

## What it does
Brief explanation

## Usage
Code example

## Configuration
If applicable

## Tests
How to run tests
```

#### Code Comments
Only for complex logic, algorithms, or non-obvious decisions.

### Type Safety

- ✅ **Do**: Use strict TypeScript (`strict: true`)
- ✅ **Do**: Avoid `any` type
- ✅ **Do**: Export types from modules
- ❌ **Don't**: Skip type annotations
- ❌ **Don't**: Use `Object` or `{}` as catch-all types

## Checker Implementation Checklist

When adding a new checker:

- [ ] Create `{domain}.checker.ts`
- [ ] Implement `Checker` interface
- [ ] Create `{domain}.checker.spec.ts` with unit tests
- [ ] Each check returns `AuditIssue[]` with proper structure
- [ ] Handle edge cases (empty HTML, missing data)
- [ ] Add documentation comment explaining the rule
- [ ] Update `EXTENDING_CHECKERS.md` with example
- [ ] Register in AuditService
- [ ] Run `npm test` (all tests pass)
- [ ] Run `npm run build` (TypeScript compiles)

## Architecture Principles

1. **Single Responsibility** — Each checker handles one domain
2. **Composition over Inheritance** — Use interfaces, not base classes
3. **Fail Gracefully** — Checker errors don't crash audit
4. **Stateless Checkers** — No shared state between runs
5. **Immutable Data** — Don't modify CrawledPage or SiteContext
6. **Type-First** — Define interfaces before implementation

## Future Roadmap Checkers

1. **Technical** (medium complexity)
   - Validate status codes, robots.txt, sitemap
   - Detect duplicate content, broken links
   - Check WWW consistency

2. **Internal Linking** (high complexity)
   - Calculate click depth (BFS)
   - Find orphan pages
   - Analyze link distribution

3. **Content Quality** (medium complexity)
   - Word count, keyword density
   - TF-IDF analysis (English)
   - Vocabulary diversity

4. **Performance** (medium complexity)
   - Core Web Vitals, page size
   - Image optimization
   - Request count

---

**Last Updated**: July 27, 2026
**Version**: 1.0.0
