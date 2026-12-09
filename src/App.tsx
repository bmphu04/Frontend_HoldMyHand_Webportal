import { lazy, Suspense, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'

import { useAuthStore } from './stores/authStore'

const Login = lazy(() => import('./pages/auth/Login'))
const Register = lazy(() => import('./pages/auth/Register'))
const LandingHome = lazy(() => import('./pages/portal/LandingHome'))
const Transaction = lazy(() => import('./pages/transaction/Transaction'))

const PortalLayout = lazy(() => import('./components/layout/PortalLayout'))
const PortalHome = lazy(() => import('./pages/portal/Home'))
const PortalHistory = lazy(() => import('./pages/portal/History'))
const PortalRanking = lazy(() => import('./pages/portal/Ranking'))
const PortalAchievements = lazy(() => import('./pages/portal/Achievements'))
const PortalTransactions = lazy(() => import('./pages/portal/Transactions'))

const AdminLayout = lazy(() => import('./components/layout/Layout'))
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const AccountManagement = lazy(() => import('./pages/admin/AccountManagement'))
const AuditLogs = lazy(() => import('./pages/admin/AuditLogs'))
const ActiveRooms = lazy(() => import('./pages/admin/ActiveRooms'))
const CoinPackages = lazy(() => import('./pages/admin/CoinPackages'))
const PurchaseTransactions = lazy(() => import('./pages/admin/PurchaseTransactions'))
const WalletTransactions = lazy(() => import('./pages/admin/WalletTransactions'))
const SkinManagement = lazy(() => import('./pages/admin/SkinManagement'))

const ModeratorLayout = lazy(() => import('./components/layout/ModeratorLayout'))
const ModDashboard = lazy(() => import('./pages/moderator/Dashboard'))
const CharacterStats = lazy(() => import('./pages/moderator/CharacterStats'))
const QuestManagement = lazy(() => import('./pages/moderator/QuestManagement'))
const QuestDetail = lazy(() => import('./pages/moderator/QuestDetail'))
const AchievementManagement = lazy(() => import('./pages/moderator/AchievementManagement'))
const ClientLogs = lazy(() => import('./pages/moderator/ClientLogs'))

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#080b12] text-slate-300">
      <div className="flex items-center gap-3 text-sm font-semibold">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-amber-400/30 border-t-amber-400" />
        Đang tải giao diện...
      </div>
    </div>
  )
}

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: ReactNode
  allowedRoles?: string[]
}) {
  const { isAuthenticated, user } = useAuthStore()

  if (!isAuthenticated) {
    return <Navigate to="/" replace />
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    // Route theo role về trang phù hợp
    if (user.role === 'Admin') return <Navigate to="/admin" replace />
    if (user.role === 'Moderator') return <Navigate to="/moderator" replace />
    return <Navigate to="/portal" replace />
  }

  return <>{children}</>
}

function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
      {/* Public Game Portal Homepage */}
      <Route path="/" element={<LandingHome />} />

      {/* Public Top-Up / Transaction Page */}
      <Route path="/transaction" element={<Transaction />} />

      {/* Auth routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Web Portal - Player */}
      <Route
        path="/portal"
        element={
          <ProtectedRoute allowedRoles={['Player']}>
            <PortalLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<PortalHome />} />
        <Route path="history" element={<PortalHistory />} />
        <Route path="ranking" element={<PortalRanking />} />
        <Route path="achievements" element={<PortalAchievements />} />
        <Route path="transactions" element={<PortalTransactions />} />
      </Route>

      {/* Admin Panel */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['Admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="accounts" element={<AccountManagement />} />
        <Route path="audit-logs" element={<AuditLogs />} />
        <Route path="rooms" element={<ActiveRooms />} />
        <Route path="coin-packages" element={<CoinPackages />} />
        <Route path="purchases" element={<PurchaseTransactions />} />
        <Route path="wallet-transactions" element={<WalletTransactions />} />
        <Route path="skins" element={<SkinManagement />} />
        <Route path="transactions" element={<Navigate to="/admin/wallet-transactions" replace />} />
      </Route>

      {/* Moderator Panel */}
      <Route
        path="/moderator"
        element={
          <ProtectedRoute allowedRoles={['Moderator']}>
            <ModeratorLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ModDashboard />} />
        <Route path="characters" element={<CharacterStats />} />
        <Route path="quests" element={<QuestManagement />} />
        <Route path="quests/:id" element={<QuestDetail />} />
        <Route path="achievements" element={<AchievementManagement />} />
        <Route path="logs" element={<ClientLogs />} />
        <Route
          path="level-parameters"
          element={<Navigate to="/moderator/quests?view=params" replace />}
        />
      </Route>

      {/* Fallback to homepage */}
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

export default App

