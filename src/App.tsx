import { Routes, Route, Navigate } from 'react-router-dom'

import { useAuthStore } from './stores/authStore'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import PortalLayout from './components/layout/PortalLayout'
import AdminLayout from './components/layout/Layout'
import ModeratorLayout from './components/layout/ModeratorLayout'
import {
  LandingHome,
  PortalAchievements,
  PortalHome,
  PortalHistory,
  PortalRanking,
} from './pages/portal'
import { Transaction } from './pages/transaction'
import AdminDashboard from './pages/admin/Dashboard'
import AccountManagement from './pages/admin/AccountManagement'
import AuditLogs from './pages/admin/AuditLogs'
import ActiveRooms from './pages/admin/ActiveRooms'
import CoinPackages from './pages/admin/CoinPackages'
import PurchaseTransactions from './pages/admin/PurchaseTransactions'
import WalletTransactions from './pages/admin/WalletTransactions'
import ModDashboard from './pages/moderator/Dashboard'
import CharacterStats from './pages/moderator/CharacterStats'
import QuestManagement from './pages/moderator/QuestManagement'
import QuestDetail from './pages/moderator/QuestDetail'
import AchievementManagement from './pages/moderator/AchievementManagement'

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode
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
        <Route
          path="level-parameters"
          element={<Navigate to="/moderator/quests?view=params" replace />}
        />
      </Route>

      {/* Fallback to homepage */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App

