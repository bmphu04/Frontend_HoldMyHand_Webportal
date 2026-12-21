import { lazy, Suspense, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'

import { useAuthStore } from './stores/authStore'
import { routeModules } from './routeModules'

const Login = lazy(routeModules.login)
const Register = lazy(routeModules.register)
const LandingHome = lazy(routeModules.landingHome)
const Transaction = lazy(routeModules.transaction)

const PortalLayout = lazy(routeModules.portalLayout)
const PortalHome = lazy(routeModules.portalHome)
const PortalHistory = lazy(routeModules.portalHistory)
const PortalRanking = lazy(routeModules.portalRanking)
const PortalAchievements = lazy(routeModules.portalAchievements)
const PortalTransactions = lazy(routeModules.portalTransactions)

const AdminLayout = lazy(routeModules.adminLayout)
const AdminDashboard = lazy(routeModules.adminDashboard)
const AccountManagement = lazy(routeModules.accountManagement)
const AuditLogs = lazy(routeModules.auditLogs)
const ModeratorRooms = lazy(routeModules.moderatorRooms)
const CoinPackages = lazy(routeModules.coinPackages)
const PurchaseTransactions = lazy(routeModules.purchaseTransactions)
const WalletTransactions = lazy(routeModules.walletTransactions)
const SkinManagement = lazy(routeModules.skinManagement)

const ModeratorLayout = lazy(routeModules.moderatorLayout)
const ModDashboard = lazy(routeModules.moderatorDashboard)
const CharacterStats = lazy(routeModules.characterStats)
const QuestManagement = lazy(routeModules.questManagement)
const QuestDetail = lazy(routeModules.questDetail)
const AchievementManagement = lazy(routeModules.achievementManagement)
const ClientLogs = lazy(routeModules.clientLogs)
const SupportReports = lazy(routeModules.supportReports)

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
        <Route path="rooms" element={<ModeratorRooms />} />
        <Route path="quests" element={<QuestManagement />} />
        <Route path="quests/:id" element={<QuestDetail />} />
        <Route path="achievements" element={<AchievementManagement />} />
        <Route path="logs" element={<ClientLogs />} />
        <Route path="reports" element={<SupportReports />} />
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

