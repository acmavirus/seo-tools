# Database Schema

## PostgreSQL Schema for SEO Audit Tool

### Tables

#### `audit_runs`
Stores metadata about each audit execution.

```sql
CREATE TABLE audit_runs (
  id SERIAL PRIMARY KEY,
  site_url VARCHAR(2048) NOT NULL,
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP,
  total_pages INTEGER,
  total_issues INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### `crawled_pages`
Stores crawled page data.

```sql
CREATE TABLE crawled_pages (
  id SERIAL PRIMARY KEY,
  audit_run_id INTEGER NOT NULL REFERENCES audit_runs(id) ON DELETE CASCADE,
  url VARCHAR(2048) NOT NULL,
  status_code INTEGER,
  title TEXT,
  meta_description TEXT,
  canonical_url VARCHAR(2048),
  html_content TEXT,  -- Store raw HTML for re-analysis
  crawled_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(audit_run_id, url)
);

CREATE INDEX idx_crawled_pages_audit_run_id ON crawled_pages(audit_run_id);
CREATE INDEX idx_crawled_pages_url ON crawled_pages(url);
```

#### `audit_issues`
Stores all audit findings.

```sql
CREATE TABLE audit_issues (
  id SERIAL PRIMARY KEY,
  audit_run_id INTEGER NOT NULL REFERENCES audit_runs(id) ON DELETE CASCADE,
  page_id INTEGER NOT NULL REFERENCES crawled_pages(id) ON DELETE CASCADE,
  rule_id VARCHAR(255) NOT NULL,  -- e.g., 'on-page:missing-title'
  severity VARCHAR(50) NOT NULL,  -- 'error', 'warning', 'info'
  url VARCHAR(2048) NOT NULL,
  message TEXT NOT NULL,
  data JSONB,  -- Extra context (length, duplicates, etc.)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  INDEX idx_rule_severity (rule_id, severity)
);

CREATE INDEX idx_audit_issues_audit_run_id ON audit_issues(audit_run_id);
CREATE INDEX idx_audit_issues_page_id ON audit_issues(page_id);
CREATE INDEX idx_audit_issues_rule_id ON audit_issues(rule_id);
CREATE INDEX idx_audit_issues_severity ON audit_issues(severity);
```

#### `internal_links`
Stores internal link graph (for click depth & orphan page analysis).

```sql
CREATE TABLE internal_links (
  id SERIAL PRIMARY KEY,
  audit_run_id INTEGER NOT NULL REFERENCES audit_runs(id) ON DELETE CASCADE,
  source_page_id INTEGER NOT NULL REFERENCES crawled_pages(id) ON DELETE CASCADE,
  target_page_id INTEGER REFERENCES crawled_pages(id) ON DELETE CASCADE,
  link_text TEXT,
  anchor_title VARCHAR(255),
  
  INDEX idx_source_target (source_page_id, target_page_id)
);

CREATE INDEX idx_internal_links_audit_run_id ON internal_links(audit_run_id);
```

### Queries Examples

**Get all issues for a site (with stats)**

```sql
SELECT 
  ar.site_url,
  COUNT(*) as total_issues,
  SUM(CASE WHEN ai.severity = 'error' THEN 1 ELSE 0 END) as errors,
  SUM(CASE WHEN ai.severity = 'warning' THEN 1 ELSE 0 END) as warnings,
  SUM(CASE WHEN ai.severity = 'info' THEN 1 ELSE 0 END) as info
FROM audit_runs ar
JOIN audit_issues ai ON ar.id = ai.audit_run_id
WHERE ar.site_url = $1
GROUP BY ar.site_url;
```

**Get duplicate titles**

```sql
SELECT 
  rule_id,
  data->>'title' as title,
  COUNT(*) as affected_pages,
  ARRAY_AGG(DISTINCT ai.url) as urls
FROM audit_issues ai
WHERE rule_id = 'on-page:duplicate-title'
GROUP BY rule_id, data->>'title'
HAVING COUNT(*) > 1;
```

**Pages with most issues**

```sql
SELECT 
  cp.url,
  COUNT(*) as issue_count,
  COUNT(CASE WHEN ai.severity = 'error' THEN 1 END) as errors
FROM crawled_pages cp
JOIN audit_issues ai ON cp.id = ai.page_id
WHERE cp.audit_run_id = $1
GROUP BY cp.url
ORDER BY issue_count DESC
LIMIT 20;
```

**Issue distribution by type**

```sql
SELECT 
  rule_id,
  severity,
  COUNT(*) as count
FROM audit_issues
WHERE audit_run_id = $1
GROUP BY rule_id, severity
ORDER BY count DESC;
```

### Sample Data Structure (JSON)

**on-page:duplicate-title**
```json
{
  "title": "My Page Title",
  "duplicateUrls": [
    "https://example.com/page1",
    "https://example.com/page2"
  ]
}
```

**on-page:title-too-short**
```json
{
  "length": 28,
  "title": "Short Title"
}
```

**on-page:missing-alt-text**
```json
{
  "missingCount": 3,
  "totalImages": 5,
  "missingPercent": 60,
  "samples": [
    "/path/to/image1.jpg",
    "/path/to/image2.jpg",
    "/path/to/image3.jpg"
  ]
}
```

### Retention Policy

- Keep audit runs for 90 days
- Archive old issues to separate tables if needed
- Delete crawled_pages when audit_run is deleted (CASCADE)

```sql
DELETE FROM audit_runs 
WHERE completed_at < CURRENT_DATE - INTERVAL '90 days';
```
