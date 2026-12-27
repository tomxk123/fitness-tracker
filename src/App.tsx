import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { DataProvider } from './hooks/useData'
import { StudyProvider } from './study/useStudy'
import { supabaseConfigured } from './lib/supabase'
import Layout from './components/Layout'
import Login from './pages/Login'
import { AuthNotice, RecoveryScreen } from './components/AccountForms'
import Setup from './pages/Setup'
import { lazy, Suspense } from 'react'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Strength = lazy(() => import('./pages/Strength'))
const Overload = lazy(() => import('./pages/Overload'))
const Running = lazy(() => import('./pages/Running'))
const Body = lazy(() => import('./pages/Body'))
const Settings = lazy(() => import('./pages/Settings'))
const StudyHome = lazy(() => import('./study/StudyHome'))
const StudySession = lazy(() => import('./study/StudySession'))
const StudyNotes = lazy(() => import('./study/StudyNotes'))
const MockHome = lazy(() => import('./study/MockHome'))
const MockExam = lazy(() => import('./study/MockExam'))
const RoundExam = lazy(() => import('./study/RoundExam'))
const StudyPlan = lazy(() => import('./study/StudyPlan'))
const TodayFlow = lazy(() => import('./study/TodayFlow'))
// 시험 계획 자동 재계산 (사이트 접속 시) — 별도 청크로 불러옴
const PlanAutoRecalc = lazy(() => import('./study/planHooks').then((m) => ({ default: m.PlanAutoRecalc })))
const AiRoot = lazy(() => import('./ai/AiRoot'))
const AiHome = lazy(() => import('./ai/AiHome'))
const AiLesson = lazy(() => import('./ai/AiLesson'))
const AiPractice = lazy(() => import('./ai/AiPractice'))
const AiStep = lazy(() => import('./ai/AiStep'))
const AiProjects = lazy(() => import('./ai/AiProjects'))
const AiTerms = lazy(() => import('./ai/AiTerms'))
const HistoryRoot = lazy(() => import('./history/HistoryRoot'))
const StudyMain = lazy(() => import('./history/StudyMain'))
const TodayRun = lazy(() => import('./history/TodayRun'))
const Roadmap = lazy(() => import('./history/Roadmap'))
const TimelinePage = lazy(() => import('./history/TimelinePage'))
const ReviewNotes = lazy(() => import('./history/ReviewNotes'))
const KhMockHome = lazy(() => import('./history/KhMockHome'))
const KhMockExam = lazy(() => import('./history/KhMockExam'))
const SubjectManager = lazy(() => import('./subjects/SubjectManager'))
const HistoryUnit = lazy(() => import('./history/HistoryUnit'))
const HistoryPractice = lazy(() => import('./history/HistoryPractice'))

function Gate() {
  const { user, loading, recovery, linkNotice, linkError } = useAuth()
  if (loading) return <div className="flex h-full items-center justify-center text-sm text-zinc-500">불러오는 중…</div>
  if (!user) return <Login />
  if (recovery) return <RecoveryScreen />
  return (
    <DataProvider>
      {(linkNotice || linkError) && (
        <div className="fixed inset-x-0 top-2 z-50 mx-auto max-w-md px-3">
          <AuthNotice />
        </div>
      )}
      <StudyProvider>
      <Suspense fallback={null}>
        <PlanAutoRecalc />
      </Suspense>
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
          {/* 공부: 지금 과목은 한국사. 영어(지텔프)는 보관된 화면으로 그대로 이용 */}
          <Route element={<HistoryRoot />}>
            <Route path="study" element={<StudyMain />} />
            <Route path="study/subjects" element={<SubjectManager />} />
            <Route path="history" element={<Navigate to="/study" replace />} />
            <Route path="history/today" element={<TodayRun />} />
            <Route path="history/roadmap" element={<Roadmap />} />
            <Route path="history/timeline" element={<TimelinePage />} />
            <Route path="history/notes" element={<ReviewNotes />} />
            <Route path="history/unit/:key" element={<HistoryUnit />} />
            <Route path="history/practice" element={<HistoryPractice />} />
            <Route path="history/mock" element={<KhMockHome />} />
            <Route path="history/mock/:id" element={<KhMockExam />} />
          </Route>
          <Route path="study/english" element={<StudyHome />} />
          <Route path="study/session/:id" element={<StudySession />} />
          <Route path="study/notes" element={<StudyNotes />} />
          <Route path="study/mock" element={<MockHome />} />
          <Route path="study/mock/:id" element={<MockExam />} />
          <Route path="study/exam/:id" element={<RoundExam />} />
          <Route path="study/plan" element={<StudyPlan />} />
          <Route path="study/today" element={<TodayFlow />} />
          <Route path="ai" element={<AiRoot />}>
            <Route index element={<AiHome />} />
            <Route path="lesson/:key" element={<AiLesson />} />
            <Route path="practice" element={<AiPractice />} />
            <Route path="step/:n" element={<AiStep />} />
            <Route path="projects" element={<AiProjects />} />
            <Route path="terms" element={<AiTerms />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      </Suspense>
      </StudyProvider>
    </DataProvider>
  )
}

export default function App() {
  if (!supabaseConfigured) return <Setup />
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
        <Gate />
      </BrowserRouter>
    </AuthProvider>
  )
}
