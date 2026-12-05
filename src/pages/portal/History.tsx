import { useCallback, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { gameApi } from '@/api'
import {
  History as HistoryIcon,
  Trophy,
  Clock,
  Gamepad2,
  XCircle,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  CheckCircle2,
  Flag,
  Sparkles,
  BarChart3,
  ListChecks,
  Users,
} from 'lucide-react'
import type {
  MatchChapterDetail,
  MatchQuestDetail,
  PlayerMatchDetailResponse,
  PlayerMatchItem,
  PlayerStatsResponse,
} from '@/types'

const PAGE_SIZE = 10

const STATUS_FILTERS: { id: string; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'Completed', label: 'Hoàn thành' },
  { id: 'Active', label: 'Đang chơi' },
  { id: 'Abandoned', label: 'Bỏ dở' },
  { id: 'Cancelled', label: 'Bị hủy' },
]

function formatDuration(seconds?: number | null): string {
  if (typeof seconds !== 'number' || Number.isNaN(seconds) || seconds <= 0) return '--:--'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}s`
  return `${secs}s`
}

function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '--'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return '--'
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getStatusBadge(status?: string) {
  const s = (status || '').toLowerCase()
  if (s === 'completed' || s === 'finished') {
    return {
      label: 'Hoàn thành',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      icon: Trophy,
    }
  }
  if (s === 'active' || s === 'ingame' || s === 'inprogress' || s === 'playing') {
    return {
      label: 'Đang chơi',
      cls: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
      icon: Gamepad2,
    }
  }
  if (s === 'cancelled' || s === 'canceled') {
    return {
      label: 'Bị hủy',
      cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
      icon: XCircle,
    }
  }
  return {
    label: 'Bỏ dở',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    icon: Clock,
  }
}

const STAT_LABEL_MAP: Record<string, string> = {
  score: 'Điểm số',
  totalScore: 'Tổng điểm',
  deaths: 'Số lần gục',
  totalDeaths: 'Tổng số lần gục',
  revives: 'Cứu đồng đội',
  puzzlesSolved: 'Câu đố đã giải',
  collectibles: 'Vật phẩm thu thập',
  coinsCollected: 'Xu thu thập',
  damageDealt: 'Sát thương gây ra',
  damageTaken: 'Sát thương nhận',
  enemiesDefeated: 'Kẻ địch hạ gục',
  kills: 'Tiêu diệt',
  jumps: 'Số lần nhảy',
  checkpoints: 'Checkpoint đạt được',
  questsCompleted: 'Quest hoàn thành',
  chaptersCompleted: 'Màn hoàn thành',
  durationSeconds: 'Thời gian (giây)',
  durationSec: 'Thời gian',
  totalDurationSeconds: 'Tổng thời gian (giây)',
  chapterTimeSec: 'Tổng thời gian qua màn',
  fullRunTimeSec: 'Thời gian hoàn thành toàn bộ',
}

function formatStatLabel(key: string): string {
  if (STAT_LABEL_MAP[key]) return STAT_LABEL_MAP[key]
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim()
}

function extractPrimitiveEntries(obj?: Record<string, unknown> | null): [string, string][] {
  if (!obj || typeof obj !== 'object') return []
  const ignored = new Set([
    'id',
    '_id',
    'sessionId',
    'matchId',
    'chapterId',
    'orderIndex',
    'scene',
    'name',
    'chapterName',
    'status',
    'startedAt',
    'endedAt',
    'createdAt',
    'updatedAt',
  ])
  const entries: [string, string][] = []
  for (const [key, val] of Object.entries(obj)) {
    if (ignored.has(key) || val === null || val === undefined) continue
    if (typeof val === 'number') {
      const normalizedKey = key.toLowerCase()
      if (normalizedKey.includes('second') || normalizedKey.endsWith('sec')) {
        entries.push([formatStatLabel(key), formatDuration(val)])
      } else {
        entries.push([formatStatLabel(key), val.toLocaleString('en-US')])
      }
    } else if (typeof val === 'string' && val.trim() !== '') {
      entries.push([formatStatLabel(key), val])
    } else if (typeof val === 'boolean') {
      entries.push([formatStatLabel(key), val ? 'Có' : 'Không'])
    }
  }
  return entries
}

export default function PortalHistory() {
  const [stats, setStats] = useState<PlayerStatsResponse | null>(null)
  const [matches, setMatches] = useState<PlayerMatchItem[]>([])
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [page, setPage] = useState<number>(1)
  const [total, setTotal] = useState<number>(0)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  // Match detail modal state
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null)
  const [matchDetail, setMatchDetail] = useState<PlayerMatchDetailResponse | null>(null)
  const [detailLoading, setDetailLoading] = useState<boolean>(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const loadStats = useCallback(async () => {
    try {
      const res = await gameApi.getMyStats()
      setStats(res)
    } catch {
      // ignore if stats fail; matches list still renders
    }
  }, [])

  const loadMatches = useCallback(async (targetPage: number, targetStatus: string) => {
    setLoading(true)
    setError(null)
    try {
      const res = await gameApi.getMyMatches({
        page: targetPage,
        limit: PAGE_SIZE,
        ...(targetStatus !== 'ALL' ? { status: targetStatus } : {}),
      })
      const list = Array.isArray(res)
        ? res
        : res.items || res.matches || res.data || []
      setMatches(list)
      const count = res.total ?? res.totalCount ?? list.length
      setTotal(count)
      const pages = res.totalPages ?? Math.max(1, Math.ceil(count / PAGE_SIZE))
      setTotalPages(Math.max(1, pages))
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        'Không thể tải lịch sử trận đấu. Vui lòng thử lại.'
      setError(typeof msg === 'string' ? msg : 'Không thể tải lịch sử trận đấu.')
      setMatches([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStats()
  }, [loadStats])

  useEffect(() => {
    loadMatches(page, statusFilter)
  }, [page, statusFilter, loadMatches])

  const handleOpenDetail = async (match: PlayerMatchItem) => {
    const id = match.id || match.sessionId || match.matchId
    if (!id) return
    setSelectedMatchId(id)
    setMatchDetail(null)
    setDetailError(null)
    setDetailLoading(true)
    try {
      const detail = await gameApi.getMatchDetail(id)
      setMatchDetail(detail)
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || 'Không thể tải chi tiết trận đấu.'
      setDetailError(typeof msg === 'string' ? msg : 'Không thể tải chi tiết trận đấu.')
    } finally {
      setDetailLoading(false)
    }
  }

  const handleCloseDetail = () => {
    setSelectedMatchId(null)
    setMatchDetail(null)
    setDetailError(null)
  }

  const handleFilterChange = (nextStatus: string) => {
    setStatusFilter(nextStatus)
    setPage(1)
  }

  const totalMatches = stats?.totalMatches ?? stats?.totalGames ?? total
  const completedMatches = stats?.completedMatches ?? stats?.completedGames ?? 0
  const abandonedMatches = stats?.abandonedMatches ?? stats?.abandonedGames ?? 0
  const cancelledMatches = stats?.abortedMatches ?? stats?.cancelledMatches ?? 0
  const totalOnlineSeconds =
    stats?.totalOnlineSec ??
    stats?.totalOnlineSeconds ??
    stats?.totalPlaytimeSeconds ??
    (stats?.totalPlaytimeMin ? stats.totalPlaytimeMin * 60 : 0)

  // Detail modal parsed sections
  const detailChapters: MatchChapterDetail[] =
    matchDetail?.chapters || matchDetail?.stages || matchDetail?.chapterStats || []
  const detailQuests: MatchQuestDetail[] =
    matchDetail?.quests || matchDetail?.questProgress || []
  const detailTotalStats = extractPrimitiveEntries(
    matchDetail?.totals || matchDetail?.totalStats || matchDetail?.summary || matchDetail?.stats
  )
  const detailDuration =
    matchDetail?.durationSec ??
    matchDetail?.fullGameDurationSeconds ??
    matchDetail?.totalDurationSeconds ??
    matchDetail?.durationSeconds ??
    null
  const detailDadName =
    matchDetail?.players?.find((player) => player.role?.toLowerCase() === 'dad')?.displayName ||
    matchDetail?.dad?.displayName ||
    matchDetail?.dad?.username ||
    matchDetail?.dadUsername ||
    '--'
  const detailChildName =
    matchDetail?.players?.find((player) => player.role?.toLowerCase() === 'child')?.displayName ||
    matchDetail?.child?.displayName ||
    matchDetail?.child?.username ||
    matchDetail?.childUsername ||
    '--'

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-mono font-bold tracking-[0.22em] text-amber-400 uppercase flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            MATCH ARCHIVE
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Lịch sử trận đấu
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Xem lại toàn bộ hành trình co-op, lọc theo trạng thái và kiểm tra chỉ số chi tiết từng màn.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            loadStats()
            loadMatches(page, statusFilter)
          }}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 hover:text-amber-300 hover:border-amber-400/40 text-xs font-bold transition-all disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Tổng số trận',
            value: totalMatches.toLocaleString('en-US'),
            sub: 'Tất cả phiên đã tham gia',
            icon: Gamepad2,
            iconClass: 'bg-pink-500/15 border-pink-500/30 text-pink-400',
          },
          {
            label: 'Hoàn thành',
            value: completedMatches.toLocaleString('en-US'),
            sub:
              totalMatches > 0
                ? `Tỉ lệ ${Math.round((completedMatches / totalMatches) * 100)}%`
                : 'Chưa có trận hoàn thành',
            icon: Trophy,
            iconClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
          },
          {
            label: 'Bỏ dở · Bị hủy',
            value: `${abandonedMatches} / ${cancelledMatches}`,
            sub: `${abandonedMatches} bỏ dở · ${cancelledMatches} bị hủy`,
            icon: XCircle,
            iconClass: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
          },
          {
            label: 'Tổng thời gian',
            value: formatDuration(totalOnlineSeconds),
            sub: 'Tính trong các trận đấu',
            icon: Clock,
            iconClass: 'bg-purple-500/15 border-purple-500/30 text-purple-400',
          },
        ].map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="relative rounded-xl bg-[#0d101b]/90 border border-white/10 p-5 hover:border-white/20 transition-all"
            >
              <span className="pointer-events-none absolute bottom-3 right-3 w-2.5 h-2.5 border-r border-b border-amber-400/35" />
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center mb-3.5 ${card.iconClass}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <p className="text-xs text-slate-400 font-medium">{card.label}</p>
              <p className="text-2xl font-extrabold text-white mt-1">{card.value}</p>
              <p className="text-[11px] text-slate-500 mt-1">{card.sub}</p>
            </div>
          )
        })}
      </div>

      {/* Matches List Card */}
      <div className="rounded-xl bg-[#0d101b]/90 border border-white/10 overflow-hidden">
        {/* Filter Bar */}
        <div className="p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <HistoryIcon className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">
              Danh sách trận đấu
            </h2>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-300">
              {total}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleFilterChange(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    active
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.28)]'
                      : 'bg-white/[0.04] border border-white/10 text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Error State */}
        {error ? (
          <div className="p-8 text-center space-y-3">
            <AlertCircle className="w-9 h-9 text-rose-400 mx-auto" />
            <p className="text-sm text-rose-300 font-semibold">{error}</p>
            <button
              type="button"
              onClick={() => loadMatches(page, statusFilter)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Thử lại
            </button>
          </div>
        ) : loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-16 rounded-xl bg-white/[0.03] border border-white/5 animate-pulse"
              />
            ))}
          </div>
        ) : matches.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <Gamepad2 className="w-11 h-11 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-300">
              {statusFilter === 'ALL'
                ? 'Bạn chưa có trận đấu nào'
                : 'Không có trận đấu nào khớp với trạng thái này'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {statusFilter === 'ALL'
                ? 'Hãy mở game và ghép đội cùng bạn bè để bắt đầu hành trình.'
                : 'Thử chuyển sang bộ lọc trạng thái khác.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {matches.map((match, idx) => {
              const badge = getStatusBadge(match.status)
              const BadgeIcon = badge.icon
              const matchId = match.id || match.sessionId || match.matchId
              const title =
                match.startChapter?.name ||
                match.chapterName ||
                match.startChapter?.scene ||
                match.scene ||
                (match.lobbyCode ? `Phòng ${match.lobbyCode}` : `Trận #${idx + 1}`)
              const durationSec =
                match.durationSec ??
                match.durationSeconds ??
                match.totalDurationSeconds ??
                (match.durationMin ? match.durationMin * 60 : null)
              const partner = match.partner?.displayName || match.partnerDisplayName || match.partnerUsername

              return (
                <div
                  key={matchId || idx}
                  onClick={() => handleOpenDetail(match)}
                  className="px-5 py-4 hover:bg-white/[0.04] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer group"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${badge.cls}`}
                    >
                      <BadgeIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors truncate">
                          {title}
                        </p>
                        {match.lobbyCode && (
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white/[0.06] text-slate-300">
                            #{match.lobbyCode}
                          </span>
                        )}
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full border font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {(match.myRole || match.role) && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
                            Vai {match.myRole || match.role}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1 truncate">
                        {formatDateTime(match.startedAt || match.createdAt)}
                        {partner ? ` · Đồng đội: ${partner}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-mono font-extrabold text-amber-300">
                        {formatDuration(durationSec)}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 uppercase">
                        Thời gian
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleOpenDetail(match)
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs font-bold text-slate-200 group-hover:border-amber-400/50 group-hover:text-amber-300 transition-all"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Chi tiết
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between gap-4 text-xs text-slate-400">
            <span>
              Trang <strong className="text-white">{page}</strong> / {totalPages} · Tổng{' '}
              <strong className="text-white">{total}</strong> trận
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Trước
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                Sau
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── MATCH DETAIL MODAL (GET /api/game/me/matches/{id}) ─── */}
      <AnimatePresence>
        {selectedMatchId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCloseDetail}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[85vh] flex flex-col bg-[#0f1320] rounded-2xl border border-white/10 shadow-2xl overflow-hidden text-slate-100"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
                <div>
                  <p className="text-[10px] font-mono font-bold tracking-[0.2em] text-amber-400 uppercase">
                    MATCH DETAIL
                  </p>
                  <h3 className="text-base font-extrabold text-white mt-0.5">
                    {matchDetail?.lobbyCode
                      ? `Chi tiết phòng #${matchDetail.lobbyCode}`
                      : 'Chi tiết trận đấu'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCloseDetail}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-6 flex-1">
                {detailLoading ? (
                  <div className="py-14 text-center space-y-3">
                    <div className="inline-block w-8 h-8 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                    <p className="text-xs text-slate-400">Đang tải chi tiết trận đấu...</p>
                  </div>
                ) : detailError ? (
                  <div className="py-10 text-center space-y-3">
                    <AlertCircle className="w-9 h-9 text-rose-400 mx-auto" />
                    <p className="text-sm text-rose-300">{detailError}</p>
                  </div>
                ) : matchDetail ? (
                  <>
                    {/* Overview Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                        <p className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-amber-400" />
                          Cặp Bố – Con
                        </p>
                        <p className="text-xs font-bold text-white mt-1.5">
                          Bố: <span className="text-amber-300">{detailDadName}</span>
                        </p>
                        <p className="text-xs font-bold text-white mt-0.5">
                          Con: <span className="text-sky-300">{detailChildName}</span>
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                        <p className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-purple-400" />
                          Tổng thời gian
                        </p>
                        <p className="text-lg font-mono font-extrabold text-amber-300 mt-1">
                          {formatDuration(detailDuration)}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {formatDateTime(matchDetail.startedAt)}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                        <p className="text-[10px] font-mono uppercase text-slate-400">
                          Trạng thái
                        </p>
                        <div className="mt-2">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-bold ${
                              getStatusBadge(matchDetail.status).cls
                            }`}
                          >
                            {getStatusBadge(matchDetail.status).label}
                          </span>
                        </div>
                        {matchDetail.endedAt && (
                          <p className="text-[11px] text-slate-500 mt-1.5">
                            Kết thúc: {formatDateTime(matchDetail.endedAt)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Total Stats */}
                    {detailTotalStats.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400 flex items-center gap-2">
                          <BarChart3 className="w-4 h-4" />
                          Tổng chỉ số trận đấu
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {detailTotalStats.map(([label, value]) => (
                            <div
                              key={label}
                              className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08]"
                            >
                              <p className="text-[11px] text-slate-400 truncate">{label}</p>
                              <p className="text-base font-extrabold text-white mt-0.5 font-mono">
                                {value}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Chapters Breakdown */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400 flex items-center gap-2">
                        <Flag className="w-4 h-4" />
                        Thời gian &amp; chỉ số từng màn ({detailChapters.length})
                      </h4>

                      {detailChapters.length === 0 ? (
                        <p className="text-xs text-slate-500 italic p-4 rounded-xl border border-dashed border-white/10">
                          Chưa có dữ liệu chi tiết theo từng màn cho trận này.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {detailChapters.map((ch, idx) => {
                            const chDuration = ch.durationSec ?? ch.durationSeconds ?? ch.timeSeconds ?? null
                            const chStats = extractPrimitiveEntries(
                              (ch.stats || ch.metrics || ch) as Record<string, unknown>
                            )
                            return (
                              <div
                                key={ch.chapterId || ch.scene || idx}
                                className="p-4 rounded-xl bg-white/[0.025] border border-white/10 space-y-3"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div>
                                    <p className="text-sm font-bold text-white">
                                      {ch.chapterName || ch.name || ch.scene || `Màn ${idx + 1}`}
                                    </p>
                                    {ch.scene && (
                                      <p className="text-[10px] font-mono text-slate-500">
                                        {ch.scene}
                                      </p>
                                    )}
                                  </div>
                                  <span className="font-mono text-sm font-extrabold text-amber-300">
                                    {formatDuration(chDuration)}
                                  </span>
                                </div>

                                {chStats.length > 0 && (
                                  <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                                    {chStats.map(([k, v]) => (
                                      <span
                                        key={k}
                                        className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06] text-slate-300"
                                      >
                                        {k}: <strong className="text-white">{v}</strong>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    {/* Quests */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-amber-400 flex items-center gap-2">
                        <ListChecks className="w-4 h-4" />
                        Nhiệm vụ / Quest ({detailQuests.length})
                      </h4>

                      {detailQuests.length === 0 ? (
                        <p className="text-xs text-slate-500 italic p-4 rounded-xl border border-dashed border-white/10">
                          Không có dữ liệu quest trong trận này.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {detailQuests.map((q, idx) => {
                            const done =
                              q.completed === true ||
                              q.isCompleted === true ||
                              (q.status || '').toLowerCase() === 'completed'
                            return (
                              <div
                                key={q.questId || q.id || idx}
                                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.025] border border-white/[0.08]"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <CheckCircle2
                                    className={`w-4 h-4 shrink-0 ${
                                      done ? 'text-emerald-400' : 'text-slate-600'
                                    }`}
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-white truncate">
                                      {q.name || q.title || `Quest #${idx + 1}`}
                                    </p>
                                    {q.chapterName && (
                                      <p className="text-[10px] text-slate-400">
                                        {q.chapterName}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <span
                                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                                    done
                                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                      : 'bg-white/5 text-slate-400 border-white/10'
                                  }`}
                                >
                                  {done ? 'HOÀN THÀNH' : q.status || 'CHƯA XONG'}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </>
                ) : null}
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-3.5 border-t border-white/10 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={handleCloseDetail}
                  className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-colors"
                >
                  Đóng
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
