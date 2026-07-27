import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import axios from 'axios'

interface Issue {
  id: number
  rule_id: string
  severity: 'error' | 'warning' | 'info'
  url: string
  message: string
}

export default function AuditDetail() {
  const { id } = useParams()
  const [audit, setAudit] = useState<any>(null)
  const [issues, setIssues] = useState<Issue[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchAudit()
  }, [id])

  const fetchAudit = async () => {
    try {
      const [auditRes, issuesRes] = await Promise.all([
        axios.get(`/api/audits/${id}`),
        axios.get(`/api/audits/${id}/issues`),
      ])
      setAudit(auditRes.data)
      setIssues(issuesRes.data.issues || [])
    } catch (err) {
      setError('Failed to load audit')
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div className="text-center py-8">Loading audit...</div>
  if (error) return <div className="bg-red-100 text-red-700 p-4 rounded">{error}</div>
  if (!audit) return <div>Audit not found</div>

  const errorCount = issues.filter((i) => i.severity === 'error').length
  const warningCount = issues.filter((i) => i.severity === 'warning').length
  const infoCount = issues.filter((i) => i.severity === 'info').length

  return (
    <div>
      <h1 className="text-3xl font-bold mb-4">{audit.siteUrl}</h1>

      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-6 rounded shadow">
          <p className="text-gray-600 mb-2">Pages</p>
          <p className="text-3xl font-bold">{audit.totalPages}</p>
        </div>
        <div className="bg-red-50 p-6 rounded shadow">
          <p className="text-red-600 mb-2">Errors</p>
          <p className="text-3xl font-bold text-red-600">{errorCount}</p>
        </div>
        <div className="bg-yellow-50 p-6 rounded shadow">
          <p className="text-yellow-600 mb-2">Warnings</p>
          <p className="text-3xl font-bold text-yellow-600">{warningCount}</p>
        </div>
        <div className="bg-blue-50 p-6 rounded shadow">
          <p className="text-blue-600 mb-2">Info</p>
          <p className="text-3xl font-bold text-blue-600">{infoCount}</p>
        </div>
      </div>

      <div className="bg-white rounded shadow overflow-hidden">
        <div className="p-6 border-b">
          <h2 className="text-2xl font-bold">Issues ({issues.length})</h2>
        </div>

        <div className="divide-y">
          {issues.length === 0 ? (
            <div className="p-6 text-center text-gray-600">No issues found</div>
          ) : (
            issues.map((issue) => (
              <div key={issue.id} className="p-6">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-semibold text-gray-900">{issue.message}</h3>
                  <span
                    className={`px-3 py-1 rounded text-sm font-medium ${
                      issue.severity === 'error'
                        ? 'bg-red-100 text-red-800'
                        : issue.severity === 'warning'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {issue.severity}
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-1">
                  <strong>URL:</strong> {issue.url}
                </p>
                <p className="text-sm text-gray-600">
                  <strong>Rule:</strong> {issue.rule_id}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
