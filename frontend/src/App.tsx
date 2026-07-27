import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import AuditDetail from './pages/AuditDetail'
import NewAudit from './pages/NewAudit'
import Layout from './components/Layout'
import './lib/axios' // Initialize axios

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/audits/new" element={<NewAudit />} />
          <Route path="/audits/:id" element={<AuditDetail />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
