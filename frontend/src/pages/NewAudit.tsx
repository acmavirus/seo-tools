import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios, { isAxiosError } from '../lib/axios'

export default function NewAudit() {
  const navigate = useNavigate()
  const [siteUrl, setSiteUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [validationError, setValidationError] = useState('')

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSiteUrl(e.target.value)
    setValidationError('')
  }

  const validateUrl = (url: string): boolean => {
    try {
      new URL(url)
      return true
    } catch {
      setValidationError('Please enter a valid URL (e.g., https://example.com)')
      return false
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!validateUrl(siteUrl)) {
      return
    }

    setLoading(true)

    try {
      const response = await axios.post('/api/audits', { siteUrl })
      // Navigate to audit detail page
      navigate(`/audits/${response.data.id}`)
    } catch (err) {
      if (isAxiosError(err)) {
        setError(err.response?.data?.error || 'Failed to create audit')
      } else {
        setError(err instanceof Error ? err.message : 'Failed to create audit')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white p-8 rounded shadow mb-6">
        <h1 className="text-2xl font-bold mb-6">Create New Audit</h1>

        {error && <div className="bg-red-100 text-red-700 p-4 rounded mb-4">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Website URL
            </label>
            <input
              type="url"
              value={siteUrl}
              onChange={handleUrlChange}
              placeholder="https://example.com"
              required
              className={`w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 ${
                validationError ? 'border-red-500 focus:ring-red-600' : 'border-gray-300 focus:ring-blue-600'
              }`}
              disabled={loading}
            />
            {validationError && <p className="text-red-600 text-sm mt-1">{validationError}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:bg-gray-400 font-semibold"
          >
            {loading ? 'Starting Audit...' : 'Start Audit'}
          </button>
        </form>
      </div>

      <div className="bg-blue-50 border border-blue-200 p-6 rounded">
        <h2 className="font-semibold text-blue-900 mb-3">What happens next?</h2>
        <ul className="list-disc list-inside space-y-2 text-blue-800">
          <li>We'll crawl all pages on your website</li>
          <li>Analyze SEO on-page factors (titles, descriptions, headings, etc.)</li>
          <li>Check for technical SEO issues</li>
          <li>Generate a detailed report with recommendations</li>
          <li>The audit may take a few minutes depending on site size</li>
        </ul>
      </div>
    </div>
  )
}
