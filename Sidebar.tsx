import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'

interface Stats {
  totalIncome: number
  totalExpenses: number
  netProfit: number
  pendingInvoices: number
}

interface MonthlyData {
  month: string
  income: number
  expenses: number
}

interface CategoryData {
  name: string
  value: number
  color: string
}

const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899']

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState<Stats>({ totalIncome: 0, totalExpenses: 0, netProfit: 0, pendingInvoices: 0 })
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([])
  const [categoryData, setCategoryData] = useState<CategoryData[]>([])
  const [recentTransactions, setRecentTransactions] = useState<any[]>([])
  const [insights, setInsights] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user) loadDashboardData()
  }, [user])

  async function loadDashboardData() {
    setLoading(true)
    try {
      // Load transactions for this year
      const yearStart = new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]
      const { data: transactions } = await supabase
        .from('transactions')
        .select('*, categories(name, color)')
        .eq('user_id', user!.id)
        .neq('status', 'void')
        .gte('date', yearStart)
        .order('date', { ascending: false })

      if (transactions) {
        const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
        const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
        
        // Monthly breakdown
        const monthly: Record<string, { income: number; expenses: number }> = {}
        transactions.forEach(t => {
          const m = new Date(t.date).toLocaleString('default', { month: 'short' })
          if (!monthly[m]) monthly[m] = { income: 0, expenses: 0 }
          if (t.type === 'income') monthly[m].income += t.amount
          if (t.type === 'expense') monthly[m].expenses += t.amount
        })
        setMonthlyData(Object.entries(monthly).map(([month, d]) => ({ month, ...d })).slice(-6))

        // Category breakdown
        const catMap: Record<string, { value: number; color: string }> = {}
        transactions.filter(t => t.type === 'expense' && t.categories).forEach(t => {
          const name = t.categories.name
          if (!catMap[name]) catMap[name] = { value: 0, color: t.categories.color }
          catMap[name].value += t.amount
        })
        setCategoryData(Object.entries(catMap).map(([name, d]) => ({ name, ...d })).slice(0, 6))

        setStats(s => ({ ...s, totalIncome: income, totalExpenses: expenses, netProfit: income - expenses }))
        setRecentTransactions(transactions.slice(0, 5))
      }

      // Pending invoices
      const { count } = await supabase
        .from('invoices')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user!.id)
        .in('status', ['sent', 'overdue'])
      setStats(s => ({ ...s, pendingInvoices: count || 0 }))

      // AI Insights
      const { data: insightsData } = await supabase
        .from('ai_insights')
        .select('*')
        .eq('user_id', user!.id)
        .eq('is_dismissed', false)
        .order('created_at', { ascending: false })
        .limit(3)
      setInsights(insightsData || [])

    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)

  const StatCard = ({ title, value, icon, color, sub }: any) => (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-gray-500 font-medium">{title}</p>
        <div className={`w-9 h-9 rounded-lg ${color} flex items-center justify-center`}>
          {icon}
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  )

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
    </div>
  )

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm">Welcome back, {user?.user_metadata?.full_name || user?.email?.split('@')[0]}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Total Income"
          value={fmt(stats.totalIncome)}
          sub="This year"
          color="bg-green-100"
          icon={<svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l5-5m0 0l5 5m-5-5v12" /></svg>}
        />
        <StatCard
          title="Total Expenses"
          value={fmt(stats.totalExpenses)}
          sub="This year"
          color="bg-red-100"
          icon={<svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 13l-5 5m0 0l-5-5m5 5V6" /></svg>}
        />
        <StatCard
          title="Net Profit"
          value={fmt(stats.netProfit)}
          sub="Income - Expenses"
          color={stats.netProfit >= 0 ? "bg-blue-100" : "bg-orange-100"}
          icon={<svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>}
        />
        <StatCard
          title="Pending Invoices"
          value={stats.pendingInvoices}
          sub="Awaiting payment"
          color="bg-yellow-100"
          icon={<svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Area Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Income vs Expenses</h2>
          {monthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={monthlyData}>
                <defs>
                  <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={v => `$${v/1000}k`} />
                <Tooltip formatter={(v: number) => fmt(v)} />
                <Area type="monotone" dataKey="income" stroke="#10b981" fill="url(#colorIncome)" name="Income" />
                <Area type="monotone" dataKey="expenses" stroke="#ef4444" fill="url(#colorExpenses)" name="Expenses" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
              No transaction data yet. Add transactions to see your chart.
            </div>
          )}
        </div>

        {/* Pie Chart */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Spending by Category</h2>
          {categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={categoryData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                  {categoryData.map((entry, index) => (
                    <Cell key={index} fill={entry.color || COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => fmt(v)} />
                <Legend iconSize={10} formatter={(v) => <span style={{ fontSize: 11 }}>{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm text-center">
              No expense data yet
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Recent Transactions</h2>
          {recentTransactions.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">No transactions yet</p>
          ) : (
            <div className="space-y-3">
              {recentTransactions.map(t => (
                <div key={t.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${t.type === 'income' ? 'bg-green-100' : 'bg-red-100'}`}>
                      {t.type === 'income'
                        ? <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l5-5m0 0l5 5m-5-5v12" /></svg>
                        : <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 13l-5 5m0 0l-5-5m5 5V6" /></svg>
                      }
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-800">{t.description || t.vendor || 'Transaction'}</p>
                      <p className="text-xs text-gray-400">{new Date(t.date).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <span className={`text-sm font-semibold ${t.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                    {t.type === 'income' ? '+' : '-'}{fmt(t.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI Insights */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <svg className="w-5 h-5 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            AI Insights
          </h2>
          {insights.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-400 text-sm">No insights yet.</p>
              <p className="text-gray-400 text-xs mt-1">Add transactions to get AI-powered insights.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {insights.map(insight => {
                const colors: Record<string, string> = {
                  info: 'bg-blue-50 border-blue-200 text-blue-800',
                  warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
                  critical: 'bg-red-50 border-red-200 text-red-800',
                  positive: 'bg-green-50 border-green-200 text-green-800',
                }
                return (
                  <div key={insight.id} className={`text-sm px-3 py-2 rounded-lg border ${colors[insight.severity]}`}>
                    <p className="font-medium">{insight.title}</p>
                    <p className="text-xs mt-0.5 opacity-80">{insight.body}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
