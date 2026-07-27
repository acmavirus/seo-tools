import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'

interface Audit {
  id: number
  site_url: string
  status: string
  total_pages: number
  total_issues: number
  created_at: string
}

export default function Dashboard() {
  const [audits, setAudits] = useState<Audit[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchAudits()
  }, [])

  const fetchAudits = async () => {
    try {
      const response = await axios.get('/api/audits', {
        params: { limit: 10, page: 1 },
      })
      setAudits(response.data.audits || [])
    } catch (err) {
      setError('Failed to load audits')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div className="text-center py-8">Loading audits...</div>

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-4">Recent Audits</h1>
        {error && <div className="bg-red-100 text-red-700 p-4 rounded mb-4">{error}</div>}
      </div>

      {audits.length === 0 ? (
        <div className="bg-white rounded shadow p-8 text-center">
          <p className="text-gray-600 mb-4">No audits found</p>
          <Link
            to="/audits/new"
            className="inline-block bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
          >
            Create First Audit
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {audits.map((audit) => (
            <Link
              key={audit.id}
              to={`/audits/${audit.id}`}
              className="bg-white p-6 rounded shadow hover:shadow-lg transition"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">{audit.site_url}</h2>
                  <p className="text-gray-600 mt-1">
                    Pages: {audit.total_pages} | Issues: {audit.total_issues}
                  </p>
                  <p className="text-sm text-gray-500 mt-2">
                    {new Date(audit.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded text-sm font-medium ${
                    audit.status === 'completed'
                      ? 'bg-green-100 text-green-800'
                      : audit.status === 'running'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {audit.status}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
