import axios, { isAxiosError } from 'axios'

// Configure base URL based on environment
const apiBaseUrl = (() => {
  // In production (Docker), nginx reverse proxies /api to the Express server
  // So we can use relative URLs starting with /api
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    // Local development through Nginx proxy
    return window.location.origin
  }
  // Docker/production environment
  return window.location.origin
})()

const instance = axios.create({
  baseURL: apiBaseUrl,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor
instance.interceptors.request.use(
  (config) => {
    // Add request ID header for logging
    config.headers['X-Request-ID'] = generateRequestId()
    return config
  },
  (error) => Promise.reject(error),
)

// Response interceptor
instance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized
      console.error('Unauthorized: redirecting to login')
    }
    return Promise.reject(error)
  },
)

function generateRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

export { isAxiosError }
export default instance
