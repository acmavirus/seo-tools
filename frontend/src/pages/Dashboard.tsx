import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from '../lib/axios'

interface Audit {
  id: number
  site_url: string
  status: string
  total_pages: number
  total_issues: number
  created_at: string
  started_at: string
  completed_at: string | null
}

export default function Dashboard() {
  const [audits, setAudits] = useState<Audit[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    fetchAudits()
    // Auto-refresh every 5 seconds
    const interval = setInterval(fetchAudits, 5000)
    return () => clearInterval(interval)
  }, [])

  const fetchAudits = async () => {
    try {
      const response = await axios.get('/api/audits?limit=20&page=1')
      setAudits(response.data.audits || [])
      setError('')
    } catch (err) {
      setError('Failed to load audits')
      console.error(err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleRefresh = () => {
    setRefreshing(true)
    fetchAudits()
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'queued':
        return 'bg-blue-100 text-blue-800'
      case 'completed':
        return 'bg-green-100 text-green-800'
      case 'running':
        return 'bg-yellow-100 text-yellow-800'
      case 'failed':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  if (loading) return <div className="text-center py-8">Loading audits...</div>

  return (
    <div>
      <div className="mb-8 flex justify-between items-center">
        <h1 className="text-3xl font-bold">Recent Audits</h1>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 disabled:bg-gray-400"
        >
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && <div className="bg-red-100 text-red-700 p-4 rounded mb-4">{error}</div>}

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
              className="bg-white p-6 rounded shadow hover:shadow-lg transition cursor-pointer"
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h2 className="text-xl font-semibold text-gray-900">{audit.site_url}</h2>
                  <p className="text-gray-600 mt-1">
                    {audit.total_pages > 0 ? (
                      <>
                        Pages: {audit.total_pages} | Issues:{' '}
                        <span className="font-semibold">{audit.total_issues}</span>
                      </>
                    ) : (
                      'Crawling...'
                    )}
                  </p>
                  <p className="text-sm text-gray-500 mt-2">
                    {new Date(audit.created_at).toLocaleDateString()}{' '}
                    {new Date(audit.created_at).toLocaleTimeString()}
                  </p>
                </div>
                <span className={`px-3 py-1 rounded text-sm font-medium whitespace-nowrap ml-4 ${getStatusColor(audit.status)}`}>
                  {audit.status === 'queued' ? (
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-4 rounded-full bg-blue-600"></div>
                      Queued
                    </div>
                  ) : audit.status === 'running' ? (
                    <div className="flex items-center gap-2">
                      <div className="animate-spin h-4 w-4 border-2 border-yellow-600 border-t-transparent rounded-full"></div>
                      Running
                    </div>
                  ) : (
                    audit.status.charAt(0).toUpperCase() + audit.status.slice(1)
                  )}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
