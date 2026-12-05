import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { DataProvider } from './hooks/useData'
import { supabaseConfigured } from './lib/supabase'
import Layout from './components/Layout'
import Login from './pages/Login'
import Setup from './pages/Setup'
import { lazy, Suspense } from 'react'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Strength = lazy(() => import('./pages/Strength'))
const Overload = lazy(() => import('./pages/Overload'))
const Running = lazy(() => import('./pages/Running'))
const Body = lazy(() => import('./pages/Body'))
const Settings = lazy(() => import('./pages/Settings'))

function Gate() {
  const { user, loading } = useAuth()
  if (loading) return <div className="flex h-full items-center justify-center text-sm text-zinc-500">불러오는 중…</div>
  if (!user) return <Login />
  return (
    <DataProvider>
      <Suspense fallback={<div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="strength" element={<Strength />} />
          <Route path="overload" element={<Overload />} />
          <Route path="running" element={<Running />} />
          <Route path="body" element={<Body />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      </Suspense>
    </DataProvider>
  )
}

export default function App() {
  if (!supabaseConfigured) return <Setup />
  return (
    <AuthProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </AuthProvider>
  )
}
