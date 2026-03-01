import { useState, useEffect } from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import AuthPage from './pages/AuthPage'
import Dashboard from './pages/Dashboard'
import TransactionsPage from './pages/TransactionsPage'
import InvoicesPage from './pages/InvoicesPage'
import BudgetsPage from './pages/BudgetsPage'
import AccountsPage from './pages/AccountsPage'
import Sidebar from './components/Sidebar'

function AppContent() {
  const { user, loading } = useAuth()
  const [currentPage, setCurrentPage] = useState('dashboard')

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">Loading AI Accounting...</p>
        </div>
      </div>
    )
  }

  if (!user) return <AuthPage />

  const pages: Record<string, JSX.Element> = {
    dashboard: <Dashboard />,
    transactions: <TransactionsPage />,
    invoices: <InvoicesPage />,
    budgets: <BudgetsPage />,
    accounts: <AccountsPage />,
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar currentPage={currentPage} onNavigate={setCurrentPage} />
      <main className="flex-1 overflow-y-auto">
        {pages[currentPage] || <Dashboard />}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
