import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { gameApi } from '@/api'
import { useAuthStore } from '@/stores/authStore'
import {
  Crown,
  Flag,
  Medal,
  Trophy,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import type {
  PlayerRankingMeEntry,
  PlayerRankingMeResponse,
  RankingEntry,
  RankingOverviewResponse,
  RankingPaginatedResponse,
  User,
} from '@/types'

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

function formatRelativeDate(dateStr?: string): string {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return '—'

  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.round(
    (todayStart.getTime() - targetStart.getTime()) / (1000 * 60 * 60 * 24)
  )

  if (diffDays === 0) return 'Hôm nay'
  if (diffDays === 1) return 'Hôm qua'
  return `${date.getDate()} thg ${date.getMonth() + 1}, ${date.getFullYear()}`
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
  if (typeof entry.bestTimeSec === 'number') return entry.bestTimeSec
  if (typeof entry.bestTimeSeconds === 'number') return entry.bestTimeSeconds
  if (typeof entry.totalTimeSeconds === 'number') return entry.totalTimeSeconds
  if (typeof entry.durationSeconds === 'number') return entry.durationSeconds
  if (typeof entry.timeSeconds === 'number') return entry.timeSeconds
  return null
}

function getMyRankTime(entry?: PlayerRankingMeEntry | null): number | null {
  if (!entry) return null
  if (typeof entry.bestTimeSec === 'number') return entry.bestTimeSec
  if (typeof entry.bestTimeSeconds === 'number') return entry.bestTimeSeconds
  if (typeof entry.durationSeconds === 'number') return entry.durationSeconds
  return null
}

function isCurrentUserEntry(entry: RankingEntry, user: User | null): boolean {
  if (!user) return false
  const userId = user.userId.toLowerCase()
  const username = user.username.toLowerCase()
  const displayName = user.displayName?.toLowerCase()
  const players = [entry.dad, entry.child]
  const ids = players.flatMap((player) => [player?.userId, player?.accountId])

  if (ids.some((id) => id?.toLowerCase() === userId)) return true

  const usernames = [
    ...players.map((player) => player?.username),
    entry.dadUsername,
    entry.childUsername,
  ]
  const displayNames = [
    ...players.map((player) => player?.displayName),
    entry.dadDisplayName,
    entry.childDisplayName,
  ]

  return (
    usernames.some((name) => name?.toLowerCase() === username) ||
    Boolean(displayName && displayNames.some((name) => name?.toLowerCase() === displayName))
  )
}

export default function PortalRanking() {
  const { user } = useAuthStore()
  const [ranking, setRanking] = useState<PlayerRankingMeResponse | null>(null)
  const [rankingOverview, setRankingOverview] = useState<RankingOverviewResponse | null>(null)
  const [leaderboardTab, setLeaderboardTab] = useState<string>('fullGame')
  const [leaderboardPage, setLeaderboardPage] = useState<number>(1)
  const [leaderboardData, setLeaderboardData] = useState<RankingPaginatedResponse | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [leaderboardLoading, setLeaderboardLoading] = useState<boolean>(false)

  const loadOverviewAndMe = useCallback(async () => {
    setLoading(true)
    const [overviewRes, rankingRes] = await Promise.allSettled([
      gameApi.getRankingOverview(3),
      gameApi.getMyRanking(),
    ])
    if (overviewRes.status === 'fulfilled') {
      setRankingOverview(overviewRes.value)
    }
    if (rankingRes.status === 'fulfilled') {
      setRanking(rankingRes.value)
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
    void loadOverviewAndMe()
  }, [loadOverviewAndMe])

  useEffect(() => {
    void loadLeaderboard(leaderboardTab, leaderboardPage)
  }, [leaderboardTab, leaderboardPage, loadLeaderboard])

  const handleSelectTab = (tab: string) => {
    setLeaderboardTab(tab)
    setLeaderboardPage(1)
  }

  const handleRefreshAll = () => {
    void loadOverviewAndMe()
    void loadLeaderboard(leaderboardTab, leaderboardPage)
  }

  const sortedOverviewChapters = useMemo(
    () =>
      [...(rankingOverview?.chapters || [])].sort(
        (a, b) => a.orderIndex - b.orderIndex
      ),
    [rankingOverview]
  )

  const currentTabMyRank = useMemo<PlayerRankingMeEntry | null>(() => {
    if (!ranking) return null
    if (leaderboardTab === 'fullGame') {
      if (ranking.fullGame) return ranking.fullGame
      if (ranking.fullGameRank || ranking.rank) {
        return {
          rank: ranking.fullGameRank ?? ranking.rank,
          bestTimeSec: ranking.bestTimeSec ?? ranking.bestTimeSeconds,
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

  const currentTabLeaderboardRank = useMemo<PlayerRankingMeEntry | null>(() => {
    const items = leaderboardData?.items ?? []
    const myEntryIndex = items.findIndex((entry) => isCurrentUserEntry(entry, user))
    if (myEntryIndex < 0) return null

    const entry = items[myEntryIndex]
    return {
      rank: entry.rank ?? (leaderboardData!.page - 1) * leaderboardData!.limit + myEntryIndex + 1,
      bestTimeSec: getEntryTime(entry),
    }
  }, [leaderboardData, user])
  const displayedMyRank = currentTabLeaderboardRank ?? currentTabMyRank
  const displayedMyTime = getMyRankTime(displayedMyRank)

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
            DUO LEADERBOARD
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Bảng xếp hạng cặp Bố – Con
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Mỗi cặp hiển thị kỷ lục thời gian tốt nhất · Phân biệt rõ theo vai Bố / Con.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={loading || leaderboardLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 hover:text-amber-300 hover:border-amber-400/40 text-xs font-bold transition-all disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading || leaderboardLoading ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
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
              onClick={() => handleSelectTab(board.key)}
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

                <h2 className="text-sm font-extrabold text-white truncate mb-3.5">
                  {board.title}
                </h2>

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

      {/* Paginated Leaderboard Table (GET /api/ranking/full-game & /api/ranking/chapters/{id|scene}) */}
      <div className="rounded-xl bg-[#0d101b]/90 border border-white/10 overflow-hidden">
        <div className="p-5 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSelectTab('fullGame')}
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
                  onClick={() => handleSelectTab(key)}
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

          {/* Highlighted My Rank Pill (GET /api/ranking/me) */}
          <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-amber-400/10 border border-amber-400/30 text-xs shrink-0">
            <Medal className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-slate-300">Hạng của bạn:</span>
            {displayedMyRank?.rank ? (
              <span className="font-mono font-extrabold text-amber-300">
                #{displayedMyRank.rank}
                {displayedMyTime ? ` · ${formatRaceTime(displayedMyTime)}` : ''}
              </span>
            ) : (
              <span className="font-semibold text-slate-400">Chưa có xếp hạng</span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {leaderboardLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-12 rounded-lg bg-white/[0.03] animate-pulse" />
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
                  <th className="py-3.5 px-5 text-right hidden md:table-cell">Số lần qua</th>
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
                  const myName = (user?.displayName || user?.username || '').toLowerCase()
                  const isMe =
                    Boolean(myName) &&
                    (names.dad.toLowerCase() === myName ||
                      names.child.toLowerCase() === myName ||
                      entry.dad?.username === user?.username ||
                      entry.child?.username === user?.username)

                  return (
                    <tr
                      key={entry.sessionId || entry.pairKey || `${rankNum}-${idx}`}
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
                      <td className="py-3.5 px-5 font-semibold text-white">{names.dad}</td>
                      <td className="py-3.5 px-5 font-semibold text-slate-200">
                        {names.child}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-extrabold text-amber-300">
                        {formatRaceTime(timeSec)}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-xs text-slate-300 hidden md:table-cell">
                        {entry.clears ?? '—'}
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

        {/* Pagination */}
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
    </motion.div>
  )
}
