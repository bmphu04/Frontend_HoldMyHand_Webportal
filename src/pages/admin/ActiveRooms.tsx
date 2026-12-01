import { useCallback, useEffect, useMemo, useState } from 'react'
import { roomsApi } from '@/api'
import type { LiveRoomsStreamState } from '@/api/rooms'
import { MagicCard } from '@/components/ui'
import {
  Activity,
  Clock,
  RefreshCw,
  Wifi,
  WifiOff,
  AlertTriangle,
  Pause,
  Play,
  Flag,
} from 'lucide-react'
import type { AdminLiveRoom, LiveRoomPlayer } from '@/types'

type RoomFilter = 'ALL' | 'PLAYING' | 'WAITING' | 'STALE'

function isRoomStale(room: AdminLiveRoom): boolean {
  return Boolean(room.isStale || room.stale)
}

function isRoomPlaying(room: AdminLiveRoom): boolean {
  const s = (room.status || '').toLowerCase()
  return s === 'ingame' || s === 'active' || s === 'playing' || s === 'inprogress'
}

function isRoomWaiting(room: AdminLiveRoom): boolean {
  const s = (room.status || '').toLowerCase()
  return s === 'waiting' || s === 'ready' || s === 'lobby'
}

function extractPlayers(room: AdminLiveRoom): { dad?: string; child?: string } {
  let dad: string | undefined
  let child: string | undefined

  if (Array.isArray(room.players) && room.players.length > 0) {
    room.players.forEach((p: LiveRoomPlayer) => {
      const name = p.displayName || p.username
      const role = (p.role || '').toLowerCase()
      if (role === 'dad' || role === 'father' || role === 'bố') {
        dad = name
      } else if (role === 'child' || role === 'son' || role === 'con') {
        child = name
      } else if (!dad) {
        dad = name
      } else if (!child) {
        child = name
      }
    })
  }

  if (!dad) {
    dad = room.dad?.displayName || room.dad?.username || room.dadUsername || room.player1Username
  }
  if (!child) {
    child =
      room.child?.displayName || room.child?.username || room.childUsername || room.player2Username
  }

  return { dad, child }
}

function getElapsedSeconds(room: AdminLiveRoom, nowMs: number, syncedAtMs: number): number {
  const serverSec =
    typeof room.elapsedSeconds === 'number'
      ? room.elapsedSeconds
      : typeof room.playedSeconds === 'number'
        ? room.playedSeconds
        : typeof room.durationSeconds === 'number'
          ? room.durationSeconds
          : null

  if (serverSec !== null) {
    const delta = isRoomPlaying(room) && !isRoomStale(room)
      ? Math.max(0, Math.floor((nowMs - syncedAtMs) / 1000))
      : 0
    return Math.max(0, Math.floor(serverSec) + delta)
  }

  const refTime = room.startedAt || room.createdAt
  if (refTime) {
    const parsed = new Date(refTime).getTime()
    if (!Number.isNaN(parsed)) {
      return Math.max(0, Math.floor((nowMs - parsed) / 1000))
    }
  }
  return 0
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export default function ActiveRooms() {
  const [rooms, setRooms] = useState<AdminLiveRoom[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [streamEnabled, setStreamEnabled] = useState<boolean>(true)
  const [streamState, setStreamState] = useState<LiveRoomsStreamState>('disconnected')
  const [filter, setFilter] = useState<RoomFilter>('ALL')
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(Date.now())
  const [nowMs, setNowMs] = useState<number>(Date.now())

  // 1-second local tick so played timers update smoothly between SSE pushes
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  // REST snapshot: GET /api/admin/rooms/live
  const loadLiveSnapshot = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await roomsApi.getLiveRooms()
      setRooms(data.rooms)
      setLastSyncedAt(Date.now())
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || 'Không thể tải danh sách phòng live.'
      setError(typeof msg === 'string' ? msg : 'Không thể tải danh sách phòng live.')
    } finally {
      setLoading(false)
    }
  }, [])

  // Initial snapshot on mount
  useEffect(() => {
    void loadLiveSnapshot()
  }, [loadLiveSnapshot])

  // Realtime SSE stream: GET /api/admin/rooms/live/stream (via fetch with auto-reconnect)
  useEffect(() => {
    if (!streamEnabled) {
      setStreamState('disconnected')
      return
    }

    const unsubscribe = roomsApi.subscribeLiveRooms({
      onData: (data) => {
        setRooms(data.rooms)
        setLastSyncedAt(Date.now())
        setLoading(false)
        setError(null)
      },
      onStateChange: (nextState) => {
        setStreamState(nextState)
      },
      onError: (msg) => {
        setError(msg)
      },
    })

    return () => {
      unsubscribe()
    }
  }, [streamEnabled])

  const stats = useMemo(
    () => ({
      total: rooms.length,
      playing: rooms.filter((r) => isRoomPlaying(r)).length,
      waiting: rooms.filter((r) => isRoomWaiting(r)).length,
      stale: rooms.filter((r) => isRoomStale(r)).length,
    }),
    [rooms]
  )

  const filteredRooms = useMemo(() => {
    if (filter === 'PLAYING') return rooms.filter((r) => isRoomPlaying(r))
    if (filter === 'WAITING') return rooms.filter((r) => isRoomWaiting(r))
    if (filter === 'STALE') return rooms.filter((r) => isRoomStale(r))
    return rooms
  }, [rooms, filter])

  const streamBadge = useMemo(() => {
    if (!streamEnabled || streamState === 'disconnected') {
      return {
        label: 'Realtime tạm dừng',
        cls: 'bg-slate-800/80 text-slate-400 border-slate-700',
        dot: 'bg-slate-500',
      }
    }
    if (streamState === 'connected') {
      return {
        label: 'Live SSE',
        cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
        dot: 'bg-emerald-400 animate-pulse',
      }
    }
    return {
      label: streamState === 'reconnecting' ? 'Đang kết nối lại...' : 'Đang kết nối SSE...',
      cls: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
      dot: 'bg-amber-400 animate-pulse',
    }
  }, [streamEnabled, streamState])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Phòng co-op</h2>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Giám sát realtime các phòng đang chơi, đang chờ và cảnh báo phòng mất kết nối (stale)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Stream Status Indicator */}
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${streamBadge.cls}`}
          >
            <span className={`w-2 h-2 rounded-full ${streamBadge.dot}`} />
            {streamState === 'connected' ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            {streamBadge.label}
          </span>

          {/* Toggle SSE Realtime */}
          <button
            type="button"
            onClick={() => setStreamEnabled((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141a26] border border-slate-800 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-[#1a2232] transition-colors"
          >
            {streamEnabled ? (
              <>
                <Pause className="w-3.5 h-3.5 text-amber-400" />
                Tạm dừng SSE
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                Bật SSE
              </>
            )}
          </button>

          {/* Manual Snapshot Refresh */}
          <button
            type="button"
            onClick={loadLiveSnapshot}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141a26] border border-slate-800 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-[#1a2232] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadLiveSnapshot}
            className="font-bold underline hover:text-rose-200 shrink-0"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MagicCard glowColor="cyan" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Tổng phòng</p>
              <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="emerald" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Đang chơi</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.playing}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="amber" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Đang chờ</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">{stats.waiting}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="rose" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Mất kết nối (Stale)</p>
              <p className="text-2xl font-bold text-rose-400 mt-1">{stats.stale}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center">
              <WifiOff className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>
      </div>

      {/* Live Rooms Table */}
      <MagicCard glowColor="indigo" intensity={3} interactive={false} className="overflow-hidden !p-0">
        <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h3 className="font-bold text-white text-sm">Danh sách phòng live</h3>
            <span className="text-[11px] font-mono text-slate-500">
              Cập nhật: {new Date(lastSyncedAt).toLocaleTimeString('vi-VN')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `Tất cả (${stats.total})` },
                { id: 'PLAYING', label: `Đang chơi (${stats.playing})` },
                { id: 'WAITING', label: `Đang chờ (${stats.waiting})` },
                { id: 'STALE', label: `Stale (${stats.stale})` },
              ] as { id: RoomFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  filter === tab.id
                    ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                    : 'bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold tracking-wider text-[11px] uppercase bg-slate-900/40">
                <th className="px-6 py-3">Mã phòng</th>
                <th className="px-6 py-3">Vai Bố (Dad)</th>
                <th className="px-6 py-3">Vai Con (Child)</th>
                <th className="px-6 py-3">Màn hiện tại</th>
                <th className="px-6 py-3">Trạng thái</th>
                <th className="px-6 py-3 text-right">Thời gian đã chơi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 text-slate-300">
              {loading && rooms.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    Đang tải danh sách phòng live...
                  </td>
                </tr>
              ) : filteredRooms.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <Activity className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-300 font-medium">
                      {rooms.length === 0
                        ? 'Không có phòng nào đang hoạt động'
                        : 'Không có phòng nào khớp bộ lọc này'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Dữ liệu sẽ tự động cập nhật realtime qua SSE khi có phòng mới
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRooms.map((room, idx) => {
                  const stale = isRoomStale(room)
                  const playing = isRoomPlaying(room)
                  const { dad, child } = extractPlayers(room)
                  const chapterLabel =
                    room.chapterName ||
                    room.currentChapter ||
                    room.currentScene ||
                    room.scene ||
                    room.chapterId ||
                    '—'
                  const elapsed = getElapsedSeconds(room, nowMs, lastSyncedAt)

                  return (
                    <tr
                      key={room.sessionId || room.id || `${room.lobbyCode}-${idx}`}
                      className={`transition-colors ${
                        stale
                          ? 'bg-rose-500/[0.04] hover:bg-rose-500/[0.08]'
                          : 'hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded border border-amber-400/20">
                            {room.lobbyCode}
                          </span>
                          {stale && (
                            <span
                              title="Phòng bị mất tín hiệu heartbeat / mất kết nối"
                              className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/35"
                            >
                              <WifiOff className="w-3 h-3" />
                              STALE
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-3.5">
                        {dad ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                              {dad.charAt(0).toUpperCase()}
                            </div>
                            <span className="text-white font-medium">{dad}</span>
                          </div>
                        ) : (
                          <span className="text-slate-500 italic text-[11px]">Trống</span>
                        )}
                      </td>

                      <td className="px-6 py-3.5">
                        {child ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 bg-gradient-to-br from-pink-500 to-rose-600 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                              {child.charAt(0).toUpperCase()}
                            </div>
                            <span className="text-white font-medium">{child}</span>
                          </div>
                        ) : (
                          <span className="text-slate-500 italic text-[11px]">
                            Đang chờ người chơi thứ 2...
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
                          <Flag className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
                          {chapterLabel}
                        </span>
                      </td>

                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-semibold border ${
                            stale
                              ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                              : playing
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                                : room.status === 'Ready'
                                  ? 'bg-purple-500/10 text-purple-400 border-purple-500/25'
                                  : 'bg-amber-500/10 text-amber-400 border-amber-500/25'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              stale
                                ? 'bg-rose-400'
                                : playing
                                  ? 'bg-emerald-400 animate-pulse'
                                  : room.status === 'Ready'
                                    ? 'bg-purple-400'
                                    : 'bg-amber-400'
                            }`}
                          />
                          {room.status}
                        </span>
                      </td>

                      <td className="px-6 py-3.5 text-right font-mono font-bold text-amber-300">
                        {formatDuration(elapsed)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </MagicCard>
    </div>
  )
}