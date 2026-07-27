import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import axios from '../lib/axios'

interface Audit {
  id: number
  site_url: string
  status: string
  started_at: string
  completed_at: string | null
  total_pages: number
  total_issues: number
}

interface Issue {
  id: number
  rule_id: string
  severity: 'error' | 'warning' | 'info'
  url: string
  message: string
}

interface Report {
  auditId: number
  siteUrl: string
  status: string
  summary: {
    errors: number
    warnings: number
    info: number
    total: number
  }
  pages: {
    total: number
    crawled: number
  }
}

interface ComparisonIssue {
  rule_id: string
  severity: 'error' | 'warning' | 'info'
  url: string
  message: string
}

interface Comparison {
  siteUrl: string
  currentAuditId: number
  previousAuditId: number
  comparisonType: 'run-to-run'
  summary: {
    current: {
      errors: number
      warnings: number
      info: number
      total: number
    }
    previous: {
      errors: number
      warnings: number
      info: number
      total: number
    }
    delta: {
      errors: number
      warnings: number
      info: number
      total: number
    }
  }
  issues: {
    new: ComparisonIssue[]
    resolved: ComparisonIssue[]
    unchanged: ComparisonIssue[]
  }
  counts: {
    new: number
    resolved: number
    unchanged: number
  }
}

export default function AuditDetail() {
  const { id } = useParams()
  const [audit, setAudit] = useState<Audit | null>(null)
  const [report, setReport] = useState<Report | null>(null)
  const [issues, setIssues] = useState<Issue[]>([])
  const [comparison, setComparison] = useState<Comparison | null>(null)
  const [comparisonStatus, setComparisonStatus] = useState<'idle' | 'loading' | 'ready' | 'missing'>('idle')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'error' | 'warning' | 'info'>('all')
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    fetchAuditData()
    // Poll every 3 seconds if audit is running
    const interval = setInterval(() => {
      fetchAuditData()
    }, 3000)
    return () => clearInterval(interval)
  }, [id])

  const fetchAuditData = async () => {
    try {
      const [auditRes, reportRes, issuesRes] = await Promise.all([
        axios.get(`/api/audits/${id}`),
        axios.get(`/api/audits/${id}/report`),
        axios.get(`/api/audits/${id}/issues`),
      ])
      setAudit(auditRes.data)
      setReport(reportRes.data)
      setIssues(issuesRes.data.issues || [])
      setError('')
      fetchComparison()
    } catch (err) {
      setError('Failed to load audit details')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchComparison = async () => {
    if (!id) {
      return
    }

    try {
      setComparisonStatus('loading')
      const response = await axios.get(`/api/audits/${id}/comparison`)
      setComparison(response.data)
      setComparisonStatus('ready')
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setComparison(null)
        setComparisonStatus('missing')
        return
      }

      console.error('Failed to load comparison', err)
      setComparisonStatus('missing')
    }
  }

  if (loading) {
    return <div className="text-center py-8">Loading audit details...</div>
  }

  if (error || !audit || !report) {
    return (
      <div>
        <div className="bg-red-100 text-red-700 p-4 rounded mb-4">{error}</div>
        <Link to="/" className="text-blue-600 hover:underline">
          ← Back to audits
        </Link>
      </div>
    )
  }

  const filteredIssues =
    filterSeverity === 'all' ? issues : issues.filter((i) => i.severity === filterSeverity)

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'error':
        return 'bg-red-100 text-red-800 border-red-300'
      case 'warning':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300'
      case 'info':
        return 'bg-blue-100 text-blue-800 border-blue-300'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300'
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'queued':
        return 'bg-blue-100 text-blue-800'
      case 'running':
        return 'bg-yellow-100 text-yellow-800'
      case 'completed':
        return 'bg-green-100 text-green-800'
      case 'failed':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const triggerDownload = (blob: Blob, fileName: string) => {
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  }

  const getExportFileName = (contentDisposition: string | null, fallback: string) => {
    if (!contentDisposition) {
      return fallback
    }

    const match = contentDisposition.match(/filename="([^"]+)"/)
    return match?.[1] || fallback
  }

  const handleExport = async (format: 'json' | 'csv', scope: 'issues' | 'summary' = 'issues') => {
    if (!id) {
      return
    }

    try {
      setExporting(true)
      const response = await axios.get(`/api/audits/${id}/export`, {
        params: { format, scope },
        responseType: 'blob',
      })

      const defaultName = `audit-${id}-${scope}.${format}`
      const fileName = getExportFileName(response.headers['content-disposition'] || null, defaultName)
      triggerDownload(response.data, fileName)
    } catch (err) {
      console.error('Failed to export audit report', err)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div>
      <Link to="/" className="text-blue-600 hover:underline mb-4 inline-block">
        ← Back to audits
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">{audit.site_url}</h1>
        <p className="text-gray-600">
          Audit started: {new Date(audit.started_at).toLocaleString()}
          {audit.completed_at && (
            <>
              {' '}
              | Completed: {new Date(audit.completed_at).toLocaleString()}
            </>
          )}
        </p>
      </div>

      <div className="mb-6 flex flex-wrap gap-3">
        <button
          onClick={() => handleExport('json', 'issues')}
          disabled={exporting}
          className="px-4 py-2 rounded bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-60"
        >
          {exporting ? 'Đang xuất...' : 'Tải JSON report'}
        </button>
        <button
          onClick={() => handleExport('csv', 'issues')}
          disabled={exporting}
          className="px-4 py-2 rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-60"
        >
          {exporting ? 'Đang xuất...' : 'Tải CSV issues'}
        </button>
        <button
          onClick={() => handleExport('csv', 'summary')}
          disabled={exporting}
          className="px-4 py-2 rounded bg-slate-700 text-white font-medium hover:bg-slate-800 disabled:opacity-60"
        >
          {exporting ? 'Đang xuất...' : 'Tải CSV summary'}
        </button>
      </div>

      {/* Status Bar */}
      <div className="mb-8 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded border border-blue-200">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm text-gray-600">Status</p>
            <p className={`text-lg font-semibold capitalize inline-flex items-center gap-2 px-3 py-1 rounded ${getStatusBadge(audit.status)}`}>
              {audit.status === 'queued' ? (
                <>
                  <span className="h-3 w-3 rounded-full bg-blue-600"></span>
                  Queued
                </>
              ) : audit.status === 'running' ? (
                <span className="flex items-center gap-2">
                  <div className="animate-spin h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full"></div>
                  Running...
                </span>
              ) : (
                audit.status
              )}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-600">Pages Crawled</p>
            <p className="text-2xl font-bold text-gray-900">{report.pages.crawled}</p>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-6 rounded shadow border-l-4 border-gray-400">
          <p className="text-gray-600 text-sm mb-2">Total Pages</p>
          <p className="text-3xl font-bold text-gray-900">{report.pages.total}</p>
        </div>
        <div className="bg-white p-6 rounded shadow border-l-4 border-red-500">
          <p className="text-red-600 text-sm mb-2">Errors</p>
          <p className="text-3xl font-bold text-red-600">{report.summary.errors}</p>
        </div>
        <div className="bg-white p-6 rounded shadow border-l-4 border-yellow-500">
          <p className="text-yellow-600 text-sm mb-2">Warnings</p>
          <p className="text-3xl font-bold text-yellow-600">{report.summary.warnings}</p>
        </div>
        <div className="bg-white p-6 rounded shadow border-l-4 border-blue-500">
          <p className="text-blue-600 text-sm mb-2">Info</p>
          <p className="text-3xl font-bold text-blue-600">{report.summary.info}</p>
        </div>
      </div>

      {/* Comparison Panel */}
      <div className="mb-8 bg-white rounded shadow border overflow-hidden">
        <div className="p-6 border-b bg-gray-50 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Audit Comparison</h2>
            <p className="text-sm text-gray-600">So sánh với lần audit gần nhất cùng domain</p>
          </div>
          <button
            onClick={fetchComparison}
            className="px-4 py-2 rounded bg-slate-700 text-white font-medium hover:bg-slate-800"
          >
            Refresh Comparison
          </button>
        </div>

        <div className="p-6">
          {comparisonStatus === 'loading' ? (
            <div className="text-gray-600">Loading comparison...</div>
          ) : comparisonStatus === 'missing' && !comparison ? (
            <div className="text-gray-600">No previous audit found for comparison.</div>
          ) : comparison ? (
            <div className="grid gap-4 md:grid-cols-4">
              <div className="p-4 rounded border bg-green-50 border-green-200">
                <p className="text-sm text-green-700">New Issues</p>
                <p className="text-2xl font-bold text-green-800">{comparison.counts.new}</p>
              </div>
              <div className="p-4 rounded border bg-blue-50 border-blue-200">
                <p className="text-sm text-blue-700">Resolved</p>
                <p className="text-2xl font-bold text-blue-800">{comparison.counts.resolved}</p>
              </div>
              <div className="p-4 rounded border bg-gray-50 border-gray-200">
                <p className="text-sm text-gray-700">Unchanged</p>
                <p className="text-2xl font-bold text-gray-800">{comparison.counts.unchanged}</p>
              </div>
              <div className="p-4 rounded border bg-amber-50 border-amber-200">
                <p className="text-sm text-amber-700">Total Delta</p>
                <p className="text-2xl font-bold text-amber-800">
                  {comparison.summary.delta.total > 0 ? '+' : ''}
                  {comparison.summary.delta.total}
                </p>
              </div>
            </div>
          ) : (
            <div className="text-gray-600">Comparison is not available yet.</div>
          )}
        </div>
      </div>

      {/* Issues Section */}
      <div className="bg-white rounded shadow overflow-hidden">
        <div className="p-6 border-b bg-gray-50">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold">Issues ({filteredIssues.length})</h2>
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value as any)}
              className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All Severities</option>
              <option value="error">Errors Only</option>
              <option value="warning">Warnings Only</option>
              <option value="info">Info Only</option>
            </select>
          </div>
        </div>

        <div className="divide-y">
          {filteredIssues.length === 0 ? (
            <div className="p-6 text-center text-gray-600">
              {filterSeverity === 'all'
                ? 'No issues found! 🎉'
                : `No ${filterSeverity} issues found`}
            </div>
          ) : (
            filteredIssues.map((issue) => (
              <div
                key={issue.id}
                className={`p-6 border-l-4 ${getSeverityColor(issue.severity)}`}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-semibold text-gray-900 flex-1">{issue.message}</h3>
                  <span
                    className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap ml-4 ${getSeverityColor(issue.severity)}`}
                  >
                    {issue.severity.toUpperCase()}
                  </span>
                </div>
                <p className="text-sm text-gray-700 mb-2 font-mono break-all">{issue.url}</p>
                <p className="text-xs text-gray-500">{issue.rule_id}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
