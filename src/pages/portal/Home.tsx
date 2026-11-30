import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { gameApi, profileApi } from '@/api'
import { useAuthStore } from '@/stores'
import { notify } from '@/lib/toast'
import {
  Gamepad2,
  Trophy,
  Clock,
  Users,
  ArrowRight,
  Search,
  Sparkles,
  ShieldCheck,
  Calendar,
  TrendingUp,
  Crown,
  Medal,
  ChevronLeft,
  ChevronRight,
  Flag,
} from 'lucide-react'
import type {
  GameHistoryResponse,
  PlayerMatchItem,
  PlayerRankingMeEntry,
  PlayerRankingMeResponse,
  PlayerStatsResponse,
  RankingEntry,
  RankingOverviewResponse,
  RankingPaginatedResponse,
} from '@/types'

const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const LEADERBOARD_PAGE_SIZE = 10

function formatRaceTime(seconds?: number | null): string {
  if (typeof seconds !== 'number' || Number.isNaN(seconds) || seconds <= 0) return '--:--'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function getEntryNames(entry: RankingEntry): { dad: string; child: string } {
  const dad =
    entry.dad?.displayName ||
    entry.dad?.username ||
    entry.dadDisplayName ||
    entry.dadUsername ||
    'Người chơi (Bố)'
  const child =
    entry.child?.displayName ||
    entry.child?.username ||
    entry.childDisplayName ||
    entry.childUsername ||
    'Người chơi (Con)'
  return { dad, child }
}

function getEntryTime(entry: RankingEntry): number | null {
  if (typeof entry.bestTimeSeconds === 'number') return entry.bestTimeSeconds
  if (typeof entry.totalTimeSeconds === 'number') return entry.totalTimeSeconds
  if (typeof entry.durationSeconds === 'number') return entry.durationSeconds
  if (typeof entry.timeSeconds === 'number') return entry.timeSeconds
  return null
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  if (hours > 0) return `${hours}h ${mins}m`
  if (mins > 0) return `${mins}m`
  if (safe > 0) return `${safe}s`
  return '0m'
}

function formatRelativeDate(dateStr?: string): string {
  if (!dateStr) return 'Gần đây'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return 'Gần đây'

  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.round(
    (todayStart.getTime() - targetStart.getTime()) / (1000 * 60 * 60 * 24)
  )

  if (diffDays === 0) return 'Hôm nay'
  if (diffDays === 1) return 'Hôm qua'
  return `${date.getDate()} thg ${date.getMonth() + 1}`
}

function getStatusMeta(status?: string) {
  const normalized = (status || '').toLowerCase()
  if (normalized === 'completed' || normalized === 'finished' || normalized === 'win') {
    return {
      label: 'HOÀN THÀNH',
      color: 'text-emerald-400',
      iconBg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
      icon: Trophy,
    }
  }
  if (normalized === 'active' || normalized === 'ingame' || normalized === 'playing') {
    return {
      label: 'ĐANG CHƠI',
      color: 'text-purple-400',
      iconBg: 'bg-purple-500/15 border-purple-500/30 text-purple-400',
      icon: Gamepad2,
    }
  }
  if (normalized === 'cancelled' || normalized === 'canceled') {
    return {
      label: 'ĐÃ HỦY',
      color: 'text-rose-400',
      iconBg: 'bg-rose-500/15 border-rose-500/30 text-rose-400',
      icon: Clock,
    }
  }
  return {
    label: 'BỎ DỞ',
    color: 'text-amber-400',
    iconBg: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
    icon: Clock,
  }
}

export default function PortalHome() {
  const { user } = useAuthStore()
  const [stats, setStats] = useState<PlayerStatsResponse | null>(null)
  const [matches, setMatches] = useState<PlayerMatchItem[]>([])
  const [ranking, setRanking] = useState<PlayerRankingMeResponse | null>(null)
  const [rankingOverview, setRankingOverview] = useState<RankingOverviewResponse | null>(null)
  const [leaderboardTab, setLeaderboardTab] = useState<string>('fullGame')
  const [leaderboardPage, setLeaderboardPage] = useState<number>(1)
  const [leaderboardData, setLeaderboardData] = useState<RankingPaginatedResponse | null>(null)
  const [leaderboardLoading, setLeaderboardLoading] = useState<boolean>(false)
  const [legacyHistory, setLegacyHistory] = useState<GameHistoryResponse | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [searchQuery, setSearchQuery] = useState<string>(
    user?.displayName || user?.username || ''
  )

  const loadData = useCallback(async () => {
    setLoading(true)
    const [statsRes, matchesRes, rankingRes, overviewRes] = await Promise.allSettled([
      gameApi.getMyStats(),
      gameApi.getMyMatches({ page: 1, pageSize: 20 }),
      gameApi.getMyRanking(),
      gameApi.getRankingOverview(3),
    ])

    if (statsRes.status === 'fulfilled') {
      setStats(statsRes.value)
    }
    if (matchesRes.status === 'fulfilled') {
      const data = matchesRes.value
      const list = Array.isArray(data)
        ? data
        : data.items || data.matches || data.data || []
      setMatches(list)
    }
    if (rankingRes.status === 'fulfilled') {
      setRanking(rankingRes.value)
    }
    if (overviewRes.status === 'fulfilled') {
      setRankingOverview(overviewRes.value)
    }

    // Fallback to legacy history endpoint if new stats endpoint failed
    if (statsRes.status === 'rejected') {
      try {
        const hist = await profileApi.getHistory()
        setLegacyHistory(hist)
      } catch {
        // ignore fallback error
      }
    }

    setLoading(false)
  }, [])

  const loadLeaderboard = useCallback(async (tab: string, page: number) => {
    setLeaderboardLoading(true)
    try {
      const res =
        tab === 'fullGame'
          ? await gameApi.getFullGameRanking({ page, limit: LEADERBOARD_PAGE_SIZE })
          : await gameApi.getChapterRanking(tab, { page, limit: LEADERBOARD_PAGE_SIZE })
      setLeaderboardData(res)
    } catch {
      setLeaderboardData(null)
    } finally {
      setLeaderboardLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    loadLeaderboard(leaderboardTab, leaderboardPage)
  }, [leaderboardTab, leaderboardPage, loadLeaderboard])

  const handleSelectLeaderboardTab = (tab: string) => {
    setLeaderboardTab(tab)
    setLeaderboardPage(1)
  }

  // Normalized summary values
  const totalMatches =
    stats?.totalMatches ??
    stats?.totalGames ??
    legacyHistory?.totalGames ??
    matches.length ??
    0

  const completedMatches =
    stats?.completedMatches ??
    stats?.completedGames ??
    legacyHistory?.completedGames ??
    0

  const abandonedMatches =
    stats?.abandonedMatches ??
    stats?.abandonedGames ??
    legacyHistory?.abandonedGames ??
    0

  const cancelledMatches = stats?.cancelledMatches ?? 0

  const completionRate = useMemo(() => {
    if (typeof stats?.completionRate === 'number') {
      const rate = stats.completionRate <= 1 && stats.completionRate > 0
        ? stats.completionRate * 100
        : stats.completionRate
      return Math.round(rate)
    }
    if (totalMatches === 0) return 0
    return Math.round((completedMatches / totalMatches) * 100)
  }, [stats?.completionRate, totalMatches, completedMatches])

  const totalOnlineSeconds = useMemo(() => {
    if (typeof stats?.totalOnlineSeconds === 'number') return stats.totalOnlineSeconds
    if (typeof stats?.totalPlaytimeSeconds === 'number') return stats.totalPlaytimeSeconds
    if (typeof stats?.totalPlaytimeMin === 'number') return stats.totalPlaytimeMin * 60
    if (typeof legacyHistory?.totalPlaytimeMin === 'number') {
      return legacyHistory.totalPlaytimeMin * 60
    }
    return 0
  }, [stats, legacyHistory])

  const playerRank =
    ranking?.fullGame?.rank ??
    ranking?.fullGameRank ??
    ranking?.rank ??
    null

  const playerBestFullGameTime =
    ranking?.fullGame?.bestTimeSeconds ??
    ranking?.fullGame?.durationSeconds ??
    ranking?.bestTimeSeconds ??
    null

  const currentTabMyRank = useMemo<PlayerRankingMeEntry | null>(() => {
    if (!ranking) return null
    if (leaderboardTab === 'fullGame') {
      if (ranking.fullGame) return ranking.fullGame
      if (ranking.fullGameRank || ranking.rank) {
        return {
          rank: ranking.fullGameRank ?? ranking.rank,
          bestTimeSeconds: ranking.bestTimeSeconds,
          partnerUsername: ranking.partnerUsername,
          role: ranking.role,
        }
      }
      return null
    }
    const chapterMatch = (ranking.chapters || []).find(
      (c) => c.scene === leaderboardTab || c.chapterId === leaderboardTab
    )
    return chapterMatch || null
  }, [ranking, leaderboardTab])

  const sortedOverviewChapters = useMemo(
    () =>
      [...(rankingOverview?.chapters || [])].sort(
        (a, b) => a.orderIndex - b.orderIndex
      ),
    [rankingOverview]
  )

  // Compute last 7 days activity (Mon..Sun buckets)
  const weeklyActivity = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0, 0]
    let weekMatches = 0
    let weekSeconds = 0

    const now = Date.now()
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000

    matches.forEach((m) => {
      const dateStr = m.startedAt || m.createdAt
      if (!dateStr) return
      const dt = new Date(dateStr)
      if (Number.isNaN(dt.getTime())) return
      if (now - dt.getTime() <= sevenDaysMs) {
        const jsDay = dt.getDay() // 0 = Sun, 1 = Mon...
        const idx = jsDay === 0 ? 6 : jsDay - 1
        counts[idx] += 1
        weekMatches += 1
        const dur =
          m.durationSeconds ??
          m.totalDurationSeconds ??
          (m.durationMin ? m.durationMin * 60 : 0)
        weekSeconds += dur
      }
    })

    const maxCount = Math.max(...counts, 1)
    return { counts, maxCount, weekMatches, weekSeconds }
  }, [matches])

  const recentMatches = useMemo<PlayerMatchItem[]>(() => {
    if (matches.length > 0) return matches.slice(0, 4)
    if (legacyHistory?.recentGames?.length) {
      return legacyHistory.recentGames.slice(0, 4).map((g) => ({
        id: g.sessionId,
        lobbyCode: g.lobbyCode,
        chapterId: g.chapterId,
        role: g.role,
        status: g.status,
        startedAt: g.startedAt,
        durationMin: g.durationMin,
        totalScore: g.totalScore,
      }))
    }
    return []
  }, [matches, legacyHistory])

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    if (
      !trimmed ||
      trimmed.toLowerCase() === (user?.username || '').toLowerCase() ||
      trimmed.toLowerCase() === (user?.displayName || '').toLowerCase()
    ) {
      loadData()
      notify.success('Đã làm mới dữ liệu hồ sơ của bạn.')
    } else {
      notify.info(
        `Hiện tại hệ thống chỉ hỗ trợ xem thống kê chi tiết của tài khoản đang đăng nhập (@${user?.username}).`
      )
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-7"
    >
      {/* ─── TOP HERO BANNER: PLAYER DATA CENTER ─── */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#2c153f] via-[#221133] to-[#170e28] border border-purple-400/20 p-6 sm:p-8 shadow-[0_20px_60px_-20px_rgba(88,28,135,0.45)]">
        {/* Ambient glows */}
        <div className="pointer-events-none absolute -left-24 -top-24 w-72 h-72 rounded-full bg-fuchsia-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 -bottom-24 w-72 h-72 rounded-full bg-purple-600/20 blur-3xl" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left: Title & Intro */}
          <div className="lg:col-span-6 space-y-3">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold tracking-[0.2em] text-amber-400 uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              <span>PLAYER DATA CENTER · 01</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Hồ sơ <span className="text-amber-400">người chơi</span>
            </h1>

            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              Nhìn lại phong độ, thành tích và những trận đấu bạn đã cùng đồng đội vượt qua.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Dữ liệu thời gian thực ·{' '}
                <span className="text-slate-200 font-semibold">
                  {user?.displayName || user?.username}
                </span>
              </span>
            </div>
          </div>

          {/* Right: Player Lookup Box */}
          <div className="lg:col-span-6 lg:border-l lg:border-white/10 lg:pl-8 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold tracking-widest text-white uppercase">
                TRA CỨU NGƯỜI CHƠI
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-emerald-400 uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                SẴN SÀNG
              </span>
            </div>

            <form onSubmit={handleLookupSubmit} className="space-y-2">
              <label
                htmlFor="player-lookup"
                className="block text-[10px] font-mono font-semibold tracking-widest text-slate-400 uppercase"
              >
                TÊN NGƯỜI CHƠI HOẶC ID
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="player-lookup"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={user?.username || 'Nhập tên người chơi...'}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#0a0c15]/90 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-pink-400/70 transition-colors"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-fuchsia-500 hover:from-pink-400 hover:to-fuchsia-400 text-white text-sm font-bold shadow-[0_0_24px_rgba(236,72,153,0.4)] transition-all disabled:opacity-60 shrink-0"
                >
                  <Search className="w-4 h-4" />
                  Tra cứu
                </button>
              </div>
            </form>

            <div className="flex items-center justify-between text-[11px] pt-0.5">
              <span className="text-slate-400">
                Đang xem dữ liệu cho <strong className="text-slate-200">@{user?.username}</strong>.
              </span>
              <span className="font-mono font-bold text-amber-400/90 tracking-wider">
                HMH / PROFILE
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 2: PLAYER OVERVIEW (4 STAT CARDS) ─── */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono font-bold tracking-[0.22em] text-amber-400 uppercase">
              PLAYER OVERVIEW
            </p>
            <h2 className="text-xl font-extrabold text-white mt-0.5">
              Tổng quan hành trình
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-slate-400 uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5 text-amber-400" />
            <span>MÙA 2026 · CẬP NHẬT GẦN ĐÂY</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Trận đã chơi',
              value: loading ? '...' : totalMatches.toLocaleString('en-US'),
              sub: `${abandonedMatches} bỏ dở · ${cancelledMatches} bị hủy`,
              icon: Gamepad2,
              iconClass: 'bg-pink-500/15 border-pink-500/30 text-pink-400',
            },
            {
              label: 'Tỷ lệ hoàn thành',
              value: loading ? '...' : `${completionRate}%`,
              sub: `${completedMatches} / ${totalMatches} trận hoàn thành`,
              icon: Trophy,
              iconClass: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
            },
            {
              label: 'Thời gian chơi',
              value: loading ? '...' : formatDuration(totalOnlineSeconds),
              sub: `+${weeklyActivity.weekMatches} phiên trong 7 ngày qua`,
              icon: Clock,
              iconClass: 'bg-purple-500/15 border-purple-500/30 text-purple-400',
            },
            {
              label: 'Hạng Full Game',
              value: loading ? '...' : playerRank ? `#${playerRank}` : 'Chưa có',
              sub: playerBestFullGameTime
                ? `Kỷ lục: ${formatRaceTime(playerBestFullGameTime)}`
                : 'Hoàn thành full game để xếp hạng',
              icon: Users,
              iconClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
            },
          ].map((card) => {
            const Icon = card.icon
            return (
              <div
                key={card.label}
                className="relative rounded-xl bg-[#0d101b]/90 border border-white/10 p-5 hover:border-white/20 transition-all group"
              >
                {/* Bottom-right corner bracket accent */}
                <span className="pointer-events-none absolute bottom-3 right-3 w-2.5 h-2.5 border-r border-b border-amber-400/40 group-hover:border-amber-400/80 transition-colors" />

                <div
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center mb-4 ${card.iconClass}`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                <p className="text-xs text-slate-400 font-medium">{card.label}</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-white mt-1 tracking-tight">
                  {card.value}
                </p>
                <p className="text-[11px] text-slate-500 mt-1.5">{card.sub}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* ─── SECTION 3: WEEKLY ACTIVITY + RECENT SESSIONS ─── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Weekly Activity Bar Chart */}
        <div className="lg:col-span-5 rounded-xl bg-[#0d101b]/90 border border-white/10 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono font-bold tracking-[0.22em] text-amber-400 uppercase">
                  WEEKLY ACTIVITY
                </p>
                <h3 className="text-lg font-extrabold text-white mt-0.5">
                  Nhịp độ tuần này
                </h3>
              </div>
              <div className="w-8 h-8 rounded-lg bg-amber-400/10 border border-amber-400/25 flex items-center justify-center text-amber-400">
                <Clock className="w-4 h-4" />
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="mt-5 flex items-end justify-between gap-3">
              <div className="flex items-center gap-5">
                <div>
                  <p className="text-xl font-extrabold text-white font-mono leading-none">
                    {String(weeklyActivity.weekMatches).padStart(2, '0')}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">phiên chơi</p>
                </div>
                <div className="border-l border-white/10 pl-5">
                  <p className="text-xl font-extrabold text-white leading-none">
                    {formatDuration(weeklyActivity.weekSeconds)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">thời gian co-op</p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-emerald-400">
                <TrendingUp className="w-3.5 h-3.5" />
                {weeklyActivity.weekMatches > 0 ? `+${weeklyActivity.weekMatches}` : '0'}
              </span>
            </div>

            {/* 7-Day Vertical Bar Chart */}
            <div className="mt-7 h-36 flex items-end justify-between gap-2.5 px-1">
              {DAY_LABELS.map((day, idx) => {
                const count = weeklyActivity.counts[idx]
                const heightPct =
                  count > 0
                    ? Math.max(22, Math.round((count / weeklyActivity.maxCount) * 100))
                    : 10
                return (
                  <div
                    key={day}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-2 group"
                    title={`${day}: ${count} phiên chơi`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${heightPct}%` }}
                        transition={{ duration: 0.5, delay: idx * 0.05 }}
                        className={`w-full max-w-[26px] rounded-t-md transition-all ${
                          count > 0
                            ? 'bg-gradient-to-t from-purple-500/80 via-fuchsia-400 to-pink-400 shadow-[0_0_16px_rgba(236,72,153,0.35)] group-hover:brightness-110'
                            : 'bg-white/[0.08] group-hover:bg-white/15'
                        }`}
                      />
                    </div>
                    <span className="text-[10px] font-mono font-semibold text-slate-400">
                      {day}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-pink-400" />
              PHIÊN CHƠI
            </span>
            <span>7 NGÀY QUA</span>
          </div>
        </div>

        {/* Right: Recent Sessions */}
        <div className="lg:col-span-7 rounded-xl bg-[#0d101b]/90 border border-white/10 p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <p className="text-[10px] font-mono font-bold tracking-[0.22em] text-amber-400 uppercase">
                RECENT SESSIONS
              </p>
              <h3 className="text-lg font-extrabold text-white mt-0.5">
                Trận đấu gần đây
              </h3>
            </div>
            <Link
              to="/portal/history"
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300 transition-colors pt-1"
            >
              Xem tất cả
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3 flex-1">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-16 rounded-xl bg-white/[0.03] border border-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : recentMatches.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 rounded-xl border border-dashed border-white/10 bg-white/[0.015]">
              <Gamepad2 className="w-9 h-9 text-slate-600 mb-3" />
              <p className="text-sm font-semibold text-slate-300">
                Chưa có trận đấu nào gần đây
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Tạo phòng hoặc tham gia cùng đồng đội ở Sảnh chờ để bắt đầu hành trình của bạn.
              </p>
              <Link
                to="/portal/lobby"
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold transition-all"
              >
                Vào sảnh chơi
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {recentMatches.map((match, idx) => {
                const statusMeta = getStatusMeta(match.status)
                const StatusIcon = statusMeta.icon
                const title =
                  match.chapterName ||
                  match.scene ||
                  (match.lobbyCode ? `Phòng ${match.lobbyCode}` : `Trận đấu #${idx + 1}`)
                const durationSec =
                  match.durationSeconds ??
                  match.totalDurationSeconds ??
                  (match.durationMin ? match.durationMin * 60 : 0)
                const score = match.totalScore ?? match.score

                return (
                  <Link
                    key={match.id || match.sessionId || match.matchId || idx}
                    to="/portal/history"
                    className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06] hover:bg-white/[0.05] hover:border-white/15 transition-all group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${statusMeta.iconBg}`}
                      >
                        <StatusIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate group-hover:text-amber-300 transition-colors">
                          {title}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">
                          {formatRelativeDate(match.startedAt || match.createdAt)} ·{' '}
                          {match.role ? `Vai ${match.role}` : '2 người chơi'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className={`text-[11px] font-mono font-extrabold tracking-wider ${statusMeta.color}`}>
                        {statusMeta.label}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {durationSec > 0
                          ? formatDuration(durationSec)
                          : score !== undefined
                            ? `+${score} điểm`
                            : '--'}
                      </p>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* ─── SECTION 4: DUO LEADERBOARD (OVERVIEW TOP 3 + PAGINATED RANKING) ─── */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono font-bold tracking-[0.22em] text-amber-400 uppercase">
              DUO LEADERBOARD
            </p>
            <h2 className="text-xl font-extrabold text-white mt-0.5">
              Bảng xếp hạng cặp Bố – Con
            </h2>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Mỗi cặp hiển thị kỷ lục tốt nhất · Phân biệt theo vai Bố / Con
          </span>
        </div>

        {/* Top 3 Overview Cards (GET /api/ranking/overview?top=3) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              key: 'fullGame',
              title: 'Full Game',
              badge: 'TỔNG THỜI GIAN',
              totalPairs: rankingOverview?.fullGame?.totalPairs ?? 0,
              top: rankingOverview?.fullGame?.top ?? [],
              isFullGame: true,
            },
            ...sortedOverviewChapters.map((ch) => ({
              key: ch.scene || ch.chapterId,
              title: ch.name,
              badge: `MÀN ${ch.orderIndex}`,
              totalPairs: ch.totalPairs ?? 0,
              top: ch.top ?? [],
              isFullGame: false,
            })),
          ].map((board) => {
            const isActiveBoard = leaderboardTab === board.key
            return (
              <button
                key={board.key}
                type="button"
                onClick={() => handleSelectLeaderboardTab(board.key)}
                className={`text-left rounded-xl p-5 border transition-all flex flex-col justify-between ${
                  isActiveBoard
                    ? 'bg-[#131729] border-amber-400/60 shadow-[0_0_28px_-10px_rgba(245,158,11,0.4)]'
                    : 'bg-[#0d101b]/90 border-white/10 hover:border-white/25'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold tracking-wider uppercase text-amber-400">
                      {board.isFullGame ? (
                        <Crown className="w-3.5 h-3.5" />
                      ) : (
                        <Flag className="w-3.5 h-3.5" />
                      )}
                      {board.badge}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-300">
                      {board.totalPairs} cặp
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-white truncate mb-3.5">
                    {board.title}
                  </h3>

                  {loading ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map((n) => (
                        <div key={n} className="h-7 rounded bg-white/5 animate-pulse" />
                      ))}
                    </div>
                  ) : board.top.length === 0 ? (
                    <div className="py-5 text-center rounded-lg border border-dashed border-white/10 bg-white/[0.015]">
                      <p className="text-xs text-slate-500">Chưa có kỷ lục</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {board.top.slice(0, 3).map((entry, idx) => {
                        const rankNum = entry.rank ?? idx + 1
                        const names = getEntryNames(entry)
                        const timeSec = getEntryTime(entry)
                        const rankBadgeColor =
                          rankNum === 1
                            ? 'text-amber-300 bg-amber-400/15 border-amber-400/40'
                            : rankNum === 2
                              ? 'text-slate-200 bg-slate-300/15 border-slate-300/35'
                              : 'text-orange-300 bg-orange-400/15 border-orange-400/35'
                        return (
                          <div
                            key={`${board.key}-${rankNum}-${idx}`}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.05]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-5 h-5 rounded text-[10px] font-mono font-extrabold border flex items-center justify-center shrink-0 ${rankBadgeColor}`}
                              >
                                {rankNum}
                              </span>
                              <span className="text-xs text-slate-200 truncate">
                                {names.dad} &amp; {names.child}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono font-bold text-amber-300 shrink-0">
                              {formatRaceTime(timeSec)}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="mt-3.5 pt-2.5 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>TOP 3 NHANH NHẤT</span>
                  <span className={isActiveBoard ? 'text-amber-300 font-bold' : ''}>
                    {isActiveBoard ? 'Đang xem' : 'Chi tiết →'}
                  </span>
                </div>
              </button>
            )
          })}
        </div>

        {/* Full Paginated Ranking Table (GET /api/ranking/full-game & /api/ranking/chapters/{id|scene}) */}
        <div className="rounded-xl bg-[#0d101b]/90 border border-white/10 overflow-hidden">
          {/* Tabs & My Rank Summary */}
          <div className="p-5 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSelectLeaderboardTab('fullGame')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                  leaderboardTab === 'fullGame'
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                    : 'bg-white/[0.04] border border-white/10 text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                Full Game
              </button>
              {sortedOverviewChapters.map((ch) => {
                const key = ch.scene || ch.chapterId
                const active = leaderboardTab === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectLeaderboardTab(key)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                      active
                        ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                        : 'bg-white/[0.04] border border-white/10 text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    Màn {ch.orderIndex}: {ch.name}
                  </button>
                )
              })}
            </div>

            {/* Highlighted My Rank Pill (from GET /api/ranking/me) */}
            <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-amber-400/10 border border-amber-400/30 text-xs shrink-0">
              <Medal className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-slate-300">Hạng của bạn:</span>
              {currentTabMyRank?.rank ? (
                <span className="font-mono font-extrabold text-amber-300">
                  #{currentTabMyRank.rank}
                  {currentTabMyRank.bestTimeSeconds
                    ? ` · ${formatRaceTime(currentTabMyRank.bestTimeSeconds)}`
                    : ''}
                </span>
              ) : (
                <span className="font-semibold text-slate-400">Chưa có xếp hạng</span>
              )}
            </div>
          </div>

          {/* Table Content */}
          <div className="overflow-x-auto">
            {leaderboardLoading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-12 rounded-lg bg-white/[0.03] animate-pulse"
                  />
                ))}
              </div>
            ) : !leaderboardData || leaderboardData.items.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <Trophy className="w-9 h-9 text-slate-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-300">
                  Chưa có cặp Bố – Con nào ghi danh ở bảng xếp hạng này
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Hãy cùng đồng đội hoàn thành màn chơi để trở thành cặp đầu tiên lên bảng vàng!
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 bg-white/[0.02]">
                    <th className="py-3.5 px-5 w-20">Hạng</th>
                    <th className="py-3.5 px-5">Vai Bố (Dad)</th>
                    <th className="py-3.5 px-5">Vai Con (Child)</th>
                    <th className="py-3.5 px-5 text-right">Kỷ lục thời gian</th>
                    <th className="py-3.5 px-5 text-right hidden sm:table-cell">Thời điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {leaderboardData.items.map((entry, idx) => {
                    const rankNum =
                      entry.rank ??
                      (leaderboardData.page - 1) * leaderboardData.limit + idx + 1
                    const names = getEntryNames(entry)
                    const timeSec = getEntryTime(entry)
                    const achievedAt =
                      entry.achievedAt || entry.completedAt || entry.endedAt
                    const isMe =
                      user?.username &&
                      (entry.dad?.username === user.username ||
                        entry.child?.username === user.username ||
                        entry.dadUsername === user.username ||
                        entry.childUsername === user.username)

                    return (
                      <tr
                        key={entry.sessionId || `${rankNum}-${idx}`}
                        className={`transition-colors ${
                          isMe
                            ? 'bg-amber-400/[0.08] hover:bg-amber-400/[0.12]'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-3.5 px-5 font-mono font-extrabold">
                          {rankNum === 1 ? (
                            <span className="inline-flex items-center gap-1 text-amber-300">
                              <Crown className="w-4 h-4" /> #1
                            </span>
                          ) : rankNum === 2 ? (
                            <span className="text-slate-200">#2</span>
                          ) : rankNum === 3 ? (
                            <span className="text-orange-300">#3</span>
                          ) : (
                            <span className="text-slate-400">#{rankNum}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 font-semibold text-white">
                          {names.dad}
                        </td>
                        <td className="py-3.5 px-5 font-semibold text-slate-200">
                          {names.child}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono font-extrabold text-amber-300">
                          {formatRaceTime(timeSec)}
                        </td>
                        <td className="py-3.5 px-5 text-right text-xs text-slate-400 hidden sm:table-cell">
                          {formatRelativeDate(achievedAt)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination Footer */}
          {leaderboardData && leaderboardData.totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between gap-4 text-xs text-slate-400">
              <span>
                Tổng cộng <strong className="text-white">{leaderboardData.total}</strong> cặp
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={leaderboardPage <= 1 || leaderboardLoading}
                  onClick={() => setLeaderboardPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Trước
                </button>
                <span className="font-mono px-2 text-slate-300">
                  {leaderboardData.page} / {leaderboardData.totalPages}
                </span>
                <button
                  type="button"
                  disabled={
                    leaderboardPage >= leaderboardData.totalPages || leaderboardLoading
                  }
                  onClick={() =>
                    setLeaderboardPage((p) =>
                      Math.min(leaderboardData.totalPages, p + 1)
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 disabled:opacity-40 transition-colors"
                >
                  Sau
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </motion.div>
  )
}
