import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

export default function NewAudit() {
  const navigate = useNavigate()
  const [siteUrl, setSiteUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await axios.post('/api/audits', { siteUrl })
      navigate(`/audits/${response.data.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create audit')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto bg-white p-8 rounded shadow">
      <h1 className="text-2xl font-bold mb-6">Create New Audit</h1>

      {error && <div className="bg-red-100 text-red-700 p-4 rounded mb-4">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Website URL
          </label>
          <input
            type="url"
            value={siteUrl}
            onChange={(e) => setSiteUrl(e.target.value)}
            placeholder="https://example.com"
            required
            className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
            disabled={loading}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:bg-gray-400"
        >
          {loading ? 'Creating...' : 'Start Audit'}
        </button>
      </form>

      <div className="mt-6 p-4 bg-blue-50 rounded text-sm text-gray-700">
        <p className="font-semibold mb-2">This will:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Crawl all pages on your site</li>
          <li>Analyze SEO on-page factors</li>
          <li>Check technical SEO issues</li>
          <li>Generate detailed report</li>
        </ul>
      </div>
    </div>
  )
}
