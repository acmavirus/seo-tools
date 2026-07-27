/**
 * SEO Audit Tool - Main Entry Point
 */

export * from './types';
export { OnPageChecker } from './checkers/on-page.checker';
export { AuditService } from './services/audit.service';

// Example usage
import { OnPageChecker } from './checkers/on-page.checker';
import { AuditService } from './services/audit.service';
import { CrawledPage, SiteContext } from './types';

// Mock data for demonstration
const mockPage: CrawledPage = {
  url: 'https://example.com/page',
  statusCode: 200,
  html: `
    <html>
      <head>
        <title>My Page Title</title>
        <meta name="description" content="This is my page description that is not long enough for SEO.">
        <link rel="canonical" href="https://example.com/page">
      </head>
      <body>
        <h1>My Page Heading</h1>
        <h2>Section 1</h2>
        <img src="image1.jpg" alt="">
        <img src="image2.jpg" alt="Image 2">
      </body>
    </html>
  `,
  headers: {},
  crawledAt: new Date(),
};

const siteContext: SiteContext = {
  baseUrl: 'https://example.com',
  pages: [mockPage],
  allUrls: new Set(['https://example.com/page']),
  internalLinks: new Map(),
};

async function main() {
  console.log('🚀 SEO Audit Tool - Example Run\n');

  const auditService = new AuditService();
  const onPageChecker = new OnPageChecker();

  auditService.registerChecker(onPageChecker);

  const result = await auditService.audit(siteContext);

  console.log(`📊 Audit Results for: ${result.siteUrl}`);
  console.log(`📄 Total Pages: ${result.totalPages}`);
  console.log(`⚠️  Total Issues: ${result.totalIssues}`);
  console.log(`\n📈 Summary:`);
  console.log(`  ❌ Errors: ${result.summary.errors}`);
  console.log(`  ⚠️  Warnings: ${result.summary.warnings}`);
  console.log(`  ℹ️  Info: ${result.summary.info}`);

  console.log(`\n🔍 Issues Found:`);
  result.issues.forEach((issue, index) => {
    const severityIcon = {
      error: '❌',
      warning: '⚠️ ',
      info: 'ℹ️ ',
    }[issue.severity];

    console.log(`\n${index + 1}. ${severityIcon} [${issue.ruleId}]`);
    console.log(`   📍 URL: ${issue.url}`);
    console.log(`   💬 Message: ${issue.message}`);
    if (issue.data) {
      console.log(`   📋 Data: ${JSON.stringify(issue.data, null, 2)}`);
    }
  });
}

// Run if this is the main module
if (require.main === module) {
  main().catch(console.error);
}
