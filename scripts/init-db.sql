-- SEO Audit Tool Database Initialization

-- Enable Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Audit Runs Table
CREATE TABLE IF NOT EXISTS audit_runs (
  id SERIAL PRIMARY KEY,
  site_url VARCHAR(2048) NOT NULL,
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP,
  total_pages INTEGER DEFAULT 0,
  total_issues INTEGER DEFAULT 0,
  status VARCHAR(50) DEFAULT 'running', -- running, completed, failed
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_runs_site_url ON audit_runs(site_url);
CREATE INDEX idx_audit_runs_status ON audit_runs(status);
CREATE INDEX idx_audit_runs_created_at ON audit_runs(created_at DESC);

-- Crawled Pages Table
CREATE TABLE IF NOT EXISTS crawled_pages (
  id SERIAL PRIMARY KEY,
  audit_run_id INTEGER NOT NULL REFERENCES audit_runs(id) ON DELETE CASCADE,
  url VARCHAR(2048) NOT NULL,
  status_code INTEGER,
  title TEXT,
  meta_description TEXT,
  canonical_url VARCHAR(2048),
  html_content TEXT,
  crawled_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(audit_run_id, url)
);

CREATE INDEX idx_crawled_pages_audit_run_id ON crawled_pages(audit_run_id);
CREATE INDEX idx_crawled_pages_url ON crawled_pages(url);
CREATE INDEX idx_crawled_pages_status_code ON crawled_pages(status_code);

-- Audit Issues Table
CREATE TABLE IF NOT EXISTS audit_issues (
  id SERIAL PRIMARY KEY,
  audit_run_id INTEGER NOT NULL REFERENCES audit_runs(id) ON DELETE CASCADE,
  page_id INTEGER NOT NULL REFERENCES crawled_pages(id) ON DELETE CASCADE,
  rule_id VARCHAR(255) NOT NULL,
  severity VARCHAR(50) NOT NULL, -- error, warning, info
  url VARCHAR(2048) NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_issues_audit_run_id ON audit_issues(audit_run_id);
CREATE INDEX idx_audit_issues_page_id ON audit_issues(page_id);
CREATE INDEX idx_audit_issues_rule_id ON audit_issues(rule_id);
CREATE INDEX idx_audit_issues_severity ON audit_issues(severity);
CREATE INDEX idx_audit_issues_created_at ON audit_issues(created_at DESC);

-- Internal Links Table
CREATE TABLE IF NOT EXISTS internal_links (
  id SERIAL PRIMARY KEY,
  audit_run_id INTEGER NOT NULL REFERENCES audit_runs(id) ON DELETE CASCADE,
  source_page_id INTEGER NOT NULL REFERENCES crawled_pages(id) ON DELETE CASCADE,
  target_page_id INTEGER REFERENCES crawled_pages(id) ON DELETE CASCADE,
  target_url VARCHAR(2048),
  link_text TEXT,
  anchor_title VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_internal_links_audit_run_id ON internal_links(audit_run_id);
CREATE INDEX idx_internal_links_source_page_id ON internal_links(source_page_id);
CREATE INDEX idx_internal_links_target_page_id ON internal_links(target_page_id);

-- Audit Reports Summary
CREATE TABLE IF NOT EXISTS audit_reports (
  id SERIAL PRIMARY KEY,
  audit_run_id INTEGER NOT NULL UNIQUE REFERENCES audit_runs(id) ON DELETE CASCADE,
  total_errors INTEGER DEFAULT 0,
  total_warnings INTEGER DEFAULT 0,
  total_info INTEGER DEFAULT 0,
  score_on_page FLOAT,
  score_technical FLOAT,
  score_performance FLOAT,
  overall_score FLOAT,
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_reports_audit_run_id ON audit_reports(audit_run_id);

-- Update Timestamp Function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for audit_runs
CREATE TRIGGER update_audit_runs_updated_at BEFORE UPDATE ON audit_runs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Grant Permissions
GRANT CONNECT ON DATABASE seo_audit TO seo_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO seo_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO seo_user;
GRANT ALL PRIVILEGES ON SCHEMA public TO seo_user;

-- Sample Data (Optional)
-- INSERT INTO audit_runs (site_url, status) VALUES ('https://example.com', 'completed');
