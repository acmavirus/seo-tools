/**
 * Audit Routes
 * REST API for audit management and results
 */

import { Router, Request, Response } from 'express';
import { AuditModel } from '../../database/models/audit.model';
import { IssueModel } from '../../database/models/issue.model';
import { PageModel } from '../../database/models/page.model';
import { AuditComparisonService } from '../../services/audit-comparison.service';
import { ReportExportService } from '../../services/report-export.service';
import { AuditQueueService } from '../../queue/audit-queue.service';

const router = Router();
const auditQueue = new AuditQueueService();

async function buildAuditSummary(auditId: number) {
  const audit = await AuditModel.getById(auditId);
  if (!audit) {
    return null;
  }

  const severityCounts = await IssueModel.countBySeverity(auditId);
  const totalPages = await PageModel.countByAuditId(auditId);
  const issues = await IssueModel.getByAuditId(auditId);

  return {
    auditId,
    siteUrl: audit.site_url,
    status: audit.status,
    startedAt: audit.started_at,
    completedAt: audit.completed_at,
    summary: {
      errors: severityCounts.error || 0,
      warnings: severityCounts.warning || 0,
      info: severityCounts.info || 0,
      total:
        (severityCounts.error || 0) +
        (severityCounts.warning || 0) +
        (severityCounts.info || 0),
    },
    pages: {
      total: audit.total_pages || 0,
      crawled: totalPages || 0,
    },
    issues,
  };
}

// GET all audits
router.get('/', async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
    const offset = (page - 1) * limit;

    const audits = await AuditModel.getAll(limit, offset);
    const total = await AuditModel.count();

    res.json({
      audits,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Error fetching audits:', error);
    res.status(500).json({ error: 'Failed to fetch audits' });
  }
});

// GET audit by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const audit = await AuditModel.getById(parseInt(req.params.id));

    if (!audit) {
      return res.status(404).json({ error: 'Audit not found' });
    }

    res.json(audit);
  } catch (error) {
    console.error('Error fetching audit:', error);
    res.status(500).json({ error: 'Failed to fetch audit' });
  }
});

// POST new audit
router.post('/', async (req: Request, res: Response) => {
  try {
    const { siteUrl } = req.body;

    if (!siteUrl) {
      return res.status(400).json({ error: 'siteUrl is required' });
    }

    // Validate URL
    try {
      new URL(siteUrl);
    } catch {
      return res.status(400).json({ error: 'Invalid URL format' });
    }

    // Create audit record in queued state
    const audit = await AuditModel.create(siteUrl);

    try {
      await auditQueue.enqueueAudit(audit.id, siteUrl);
    } catch (queueError) {
      await AuditModel.updateStatus(
        audit.id,
        'failed',
        queueError instanceof Error ? queueError.message : String(queueError),
      );
      throw queueError;
    }

    return res.status(202).json({
      id: audit.id,
      siteUrl: audit.site_url,
      status: audit.status,
      queueStatus: 'queued',
      createdAt: audit.created_at,
    });
  } catch (error) {
    console.error('Error creating audit:', error);
    res.status(500).json({ error: 'Failed to create audit' });
  }
});

// GET audit issues
router.get('/:id/issues', async (req: Request, res: Response) => {
  try {
    const auditId = parseInt(req.params.id);
    const { ruleId, severity } = req.query;

    const audit = await AuditModel.getById(auditId);
    if (!audit) {
      return res.status(404).json({ error: 'Audit not found' });
    }

    const issues = await IssueModel.getByAuditId(auditId, {
      ruleId: ruleId as string,
      severity: severity as string,
    });

    res.json({
      auditId,
      issues,
      total: issues.length,
      filters: { ruleId, severity },
    });
  } catch (error) {
    console.error('Error fetching issues:', error);
    res.status(500).json({ error: 'Failed to fetch issues' });
  }
});

// GET audit pages
router.get('/:id/pages', async (req: Request, res: Response) => {
  try {
    const auditId = parseInt(req.params.id);

    const audit = await AuditModel.getById(auditId);
    if (!audit) {
      return res.status(404).json({ error: 'Audit not found' });
    }

    const pages = await PageModel.getByAuditId(auditId);

    res.json({
      auditId,
      pages,
      total: pages.length,
    });
  } catch (error) {
    console.error('Error fetching pages:', error);
    res.status(500).json({ error: 'Failed to fetch pages' });
  }
});

// GET page details with issues
router.get('/:auditId/pages/:pageId', async (req: Request, res: Response) => {
  try {
    const { auditId, pageId } = req.params;

    const issues = await IssueModel.getByPageId(parseInt(pageId));

    res.json({
      auditId,
      pageId,
      issues,
      total: issues.length,
    });
  } catch (error) {
    console.error('Error fetching page details:', error);
    res.status(500).json({ error: 'Failed to fetch page details' });
  }
});

// GET audit report/summary
router.get('/:id/report', async (req: Request, res: Response) => {
  try {
    const auditId = parseInt(req.params.id);

    const report = await buildAuditSummary(auditId);
    if (!report) {
      return res.status(404).json({ error: 'Audit not found' });
    }

    res.json(report);
  } catch (error) {
    console.error('Error fetching report:', error);
    res.status(500).json({ error: 'Failed to fetch report' });
  }
});

// GET audit comparison
router.get('/:id/comparison', async (req: Request, res: Response) => {
  try {
    const currentAuditId = parseInt(req.params.id);
    const againstAuditId = req.query.againstAuditId
      ? parseInt(req.query.againstAuditId as string)
      : null;

    const current = await buildAuditSummary(currentAuditId);
    if (!current) {
      return res.status(404).json({ error: 'Audit not found' });
    }

    let previous = null;

    if (againstAuditId) {
      previous = await buildAuditSummary(againstAuditId);
      if (!previous) {
        return res.status(404).json({ error: 'Comparison audit not found' });
      }
    } else {
      const previousAudit = await AuditModel.getPreviousBySiteUrl(
        current.siteUrl,
        currentAuditId,
      );
      if (!previousAudit) {
        return res.status(404).json({ error: 'No previous audit found for this site' });
      }

      previous = await buildAuditSummary(previousAudit.id);
    }

    if (!previous) {
      return res.status(404).json({ error: 'Comparison audit not found' });
    }

    if (previous.siteUrl !== current.siteUrl) {
      return res.status(400).json({ error: 'Audits must belong to the same site_url' });
    }

    const comparison = AuditComparisonService.compare({
      current: {
        auditId: current.auditId,
        siteUrl: current.siteUrl,
        summary: current.summary,
        issues: current.issues,
      },
      previous: {
        auditId: previous.auditId,
        siteUrl: previous.siteUrl,
        summary: previous.summary,
        issues: previous.issues,
      },
    });

    res.json(comparison);
  } catch (error) {
    console.error('Error comparing audits:', error);
    res.status(500).json({ error: 'Failed to compare audits' });
  }
});

// GET export audit data
router.get('/:id/export', async (req: Request, res: Response) => {
  try {
    const auditId = parseInt(req.params.id);
    const format = String(req.query.format || 'json').toLowerCase();
    const scope = String(req.query.scope || 'issues').toLowerCase();

    const audit = await AuditModel.getById(auditId);
    if (!audit) {
      return res.status(404).json({ error: 'Audit not found' });
    }

    const severityCounts = await IssueModel.countBySeverity(auditId);
    const totalPages = await PageModel.countByAuditId(auditId);
    const issues = await IssueModel.getByAuditId(auditId);

    const payload = {
      auditId,
      siteUrl: audit.site_url,
      status: audit.status,
      startedAt: audit.started_at,
      completedAt: audit.completed_at,
      summary: {
        errors: severityCounts.error || 0,
        warnings: severityCounts.warning || 0,
        info: severityCounts.info || 0,
        total:
          (severityCounts.error || 0) +
          (severityCounts.warning || 0) +
          (severityCounts.info || 0),
      },
      pages: {
        total: audit.total_pages || 0,
        crawled: totalPages || 0,
      },
      issues,
    };

    if (format === 'csv') {
      const csv =
        scope === 'summary'
          ? ReportExportService.buildCsvSummary(payload)
          : ReportExportService.buildCsvIssues(payload);

      const fileName = ReportExportService.buildFileName(
        audit.site_url,
        scope === 'summary' ? 'summary' : 'issues',
        'csv',
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      return res.send(csv);
    }

    const json = ReportExportService.buildJsonReport(payload);
    const fileName = ReportExportService.buildFileName(audit.site_url, 'report', 'json');

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    return res.send(json);
  } catch (error) {
    console.error('Error exporting audit:', error);
    res.status(500).json({ error: 'Failed to export audit' });
  }
});

export default router;
