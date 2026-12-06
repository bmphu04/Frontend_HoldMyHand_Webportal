import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { gameApi, profileApi } from '@/api'
import {
  Gamepad2,
  Trophy,
  Clock,
  Users,
  ArrowRight,
  Calendar,
  TrendingUp,
} from 'lucide-react'
import type {
  GameHistoryResponse,
  PlayerMatchItem,
  PlayerRankingMeResponse,
  PlayerStatsResponse,
} from '@/types'

const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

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
  const [stats, setStats] = useState<PlayerStatsResponse | null>(null)
  const [matches, setMatches] = useState<PlayerMatchItem[]>([])
  const [ranking, setRanking] = useState<PlayerRankingMeResponse | null>(null)
  const [legacyHistory, setLegacyHistory] = useState<GameHistoryResponse | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)
  const [matchesLoading, setMatchesLoading] = useState(true)
  const [rankingLoading, setRankingLoading] = useState(true)

  const loadData = useCallback(async () => {
    setStatsLoading(true)
    setMatchesLoading(true)
    setRankingLoading(true)

    const statsRequest = gameApi.getMyStats()
      .then(setStats)
      .catch(async () => {
        try {
          setLegacyHistory(await profileApi.getHistory())
        } catch {
          // Ignore fallback error; the remaining dashboard stays usable.
        }
      })
      .finally(() => setStatsLoading(false))

    const matchesRequest = gameApi.getMyMatches({ page: 1, pageSize: 20 })
      .then((data) => {
        const list = Array.isArray(data)
          ? data
          : data.items || data.matches || data.data || []
        setMatches(list)
      })
      .finally(() => setMatchesLoading(false))

    const rankingRequest = gameApi.getMyRanking()
      .then(setRanking)
      .finally(() => setRankingLoading(false))

    await Promise.allSettled([statsRequest, matchesRequest, rankingRequest])
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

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

  const cancelledMatches = stats?.abortedMatches ?? stats?.cancelledMatches ?? 0

  const completionRate = useMemo(() => {
    if (typeof stats?.completionRate === 'number') {
      const rate =
        stats.completionRate <= 1 && stats.completionRate > 0
          ? stats.completionRate * 100
          : stats.completionRate
      return Math.round(rate)
    }
    if (totalMatches === 0) return 0
    return Math.round((completedMatches / totalMatches) * 100)
  }, [stats?.completionRate, totalMatches, completedMatches])

  const totalOnlineSeconds = useMemo(() => {
    if (typeof stats?.totalOnlineSec === 'number') return stats.totalOnlineSec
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
    ranking?.fullGame?.bestTimeSec ??
    ranking?.fullGame?.bestTimeSeconds ??
    ranking?.fullGame?.durationSeconds ??
    ranking?.bestTimeSec ??
    ranking?.bestTimeSeconds ??
    null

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
        const jsDay = dt.getDay()
        const idx = jsDay === 0 ? 6 : jsDay - 1
        counts[idx] += 1
        weekMatches += 1
        const dur =
          m.durationSec ??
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-7"
    >
      {/* ─── SECTION 1: PLAYER OVERVIEW (4 STAT CARDS) ─── */}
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
              value: statsLoading ? '...' : totalMatches.toLocaleString('en-US'),
              sub: `${abandonedMatches} bỏ dở · ${cancelledMatches} bị hủy`,
              icon: Gamepad2,
              iconClass: 'bg-pink-500/15 border-pink-500/30 text-pink-400',
              to: undefined,
            },
            {
              label: 'Tỷ lệ hoàn thành',
              value: statsLoading ? '...' : `${completionRate}%`,
              sub: `${completedMatches} / ${totalMatches} trận hoàn thành`,
              icon: Trophy,
              iconClass: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
              to: undefined,
            },
            {
              label: 'Thời gian chơi',
              value: statsLoading ? '...' : formatDuration(totalOnlineSeconds),
              sub: `+${weeklyActivity.weekMatches} phiên trong 7 ngày qua`,
              icon: Clock,
              iconClass: 'bg-purple-500/15 border-purple-500/30 text-purple-400',
              to: undefined,
            },
            {
              label: 'Hạng Full Game',
              value: rankingLoading ? '...' : playerRank ? `#${playerRank}` : 'Chưa có',
              sub: playerBestFullGameTime
                ? `Kỷ lục: ${formatRaceTime(playerBestFullGameTime)}`
                : 'Xem bảng xếp hạng →',
              icon: Users,
              iconClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
              to: '/portal/ranking',
            },
          ].map((card) => {
            const Icon = card.icon
            const inner = (
              <div className="relative rounded-xl bg-[#0d101b]/90 border border-white/10 p-5 hover:border-white/20 transition-all group h-full">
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
                <p className="text-[11px] text-slate-500 mt-1.5 group-hover:text-slate-400 transition-colors">
                  {card.sub}
                </p>
              </div>
            )

            return card.to ? (
              <Link key={card.label} to={card.to} className="block">
                {inner}
              </Link>
            ) : (
              <div key={card.label}>{inner}</div>
            )
          })}
        </div>
      </section>

      {/* ─── SECTION 2: WEEKLY ACTIVITY + RECENT SESSIONS ─── */}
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

          {matchesLoading ? (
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
                Mở game và ghép đội cùng đồng đội để bắt đầu hành trình của bạn.
              </p>
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {recentMatches.map((match, idx) => {
                const statusMeta = getStatusMeta(match.status)
                const StatusIcon = statusMeta.icon
                const title =
                  match.startChapter?.name ||
                  match.chapterName ||
                  match.startChapter?.scene ||
                  match.scene ||
                  (match.lobbyCode ? `Phòng ${match.lobbyCode}` : `Trận đấu #${idx + 1}`)
                const durationSec =
                  match.durationSec ??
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
                          {match.myRole || match.role ? `Vai ${match.myRole || match.role}` : '2 người chơi'}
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
    </motion.div>
  )
}
