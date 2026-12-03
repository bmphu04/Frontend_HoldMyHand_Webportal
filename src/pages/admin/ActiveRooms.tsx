import { useCallback, useEffect, useMemo, useState } from 'react'
import { roomsApi } from '@/api'
import { MagicCard } from '@/components/ui'
import { notify } from '@/lib/toast'
import {
  Activity,
  AlertTriangle,
  Clock,
  Crown,
  Eye,
  KeyRound,
  Loader2,
  Lock,
  Pause,
  Play,
  PowerOff,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import type { UgsDataValue, UgsLobby, UgsLobbyPlayer } from '@/types'

type LobbyFilter = 'ALL' | 'FULL' | 'WAITING' | 'LOCKED'

function getLobbyId(lobby: UgsLobby): string {
  return String(lobby.id || lobby.lobbyId || '')
}

function getPlayerCount(lobby: UgsLobby): number {
  if (Array.isArray(lobby.players)) return lobby.players.length
  if (typeof lobby.playerCount === 'number') return lobby.playerCount
  if (typeof lobby.playersCount === 'number') return lobby.playersCount
  if (typeof lobby.maxPlayers === 'number' && typeof lobby.availableSlots === 'number') {
    return Math.max(0, lobby.maxPlayers - lobby.availableSlots)
  }
  return 0
}

function isLobbyFull(lobby: UgsLobby): boolean {
  if (typeof lobby.availableSlots === 'number') return lobby.availableSlots <= 0
  if (typeof lobby.maxPlayers === 'number' && lobby.maxPlayers > 0) {
    return getPlayerCount(lobby) >= lobby.maxPlayers
  }
  return false
}

function formatUgsValue(val: UgsDataValue | string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'object') {
    if ('value' in val && val.value !== undefined) return String(val.value)
    return JSON.stringify(val)
  }
  return String(val)
}

function extractPlayerName(player: UgsLobbyPlayer, idx: number): string {
  if (player.displayName) return player.displayName
  if (player.username) return player.username
  const data = player.data
  if (data) {
    const fromData =
      data.displayName || data.DisplayName || data.username || data.Username || data.playerName || data.PlayerName
    if (fromData) return formatUgsValue(fromData)
  }
  const id = player.id || player.playerId || player.accountId
  return id ? `${id.slice(0, 8)}...` : `Player #${idx + 1}`
}

function extractPlayerRole(player: UgsLobbyPlayer): string | null {
  if (player.role) return player.role
  const data = player.data
  if (data) {
    const r = data.role || data.Role || data.character || data.Character
    if (r) return formatUgsValue(r)
  }
  return null
}

function formatDateTime(value?: string): string {
  if (!value) return '—'
  const dt = new Date(value)
  if (Number.isNaN(dt.getTime())) return value
  return dt.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function ActiveRooms() {
  const [lobbies, setLobbies] = useState<UgsLobby[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true)
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(Date.now())
  const [search, setSearch] = useState<string>('')
  const [filter, setFilter] = useState<LobbyFilter>('ALL')

  // Lobby Detail Modal state (GET /api/admin/ugs/lobbies/{lobbyId})
  const [detailLobbyId, setDetailLobbyId] = useState<string | null>(null)
  const [detailData, setDetailData] = useState<UgsLobby | null>(null)
  const [detailLoading, setDetailLoading] = useState<boolean>(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  // Force Close Modal state (DELETE /api/admin/ugs/lobbies/{lobbyId})
  const [closingLobby, setClosingLobby] = useState<UgsLobby | null>(null)
  const [closingLoading, setClosingLoading] = useState<boolean>(false)

  const loadLobbies = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const list = await roomsApi.getUgsLobbies()
      setLobbies(list)
      setLastSyncedAt(Date.now())
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || 'Không thể tải danh sách phòng UGS Lobby.'
      setError(typeof msg === 'string' ? msg : 'Không thể tải danh sách phòng UGS Lobby.')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadLobbies()
  }, [loadLobbies])

  // Optional 5-second auto-refresh
  useEffect(() => {
    if (!autoRefresh) return
    const timer = setInterval(() => {
      void loadLobbies(true)
    }, 5000)
    return () => clearInterval(timer)
  }, [autoRefresh, loadLobbies])

  const handleOpenDetail = async (lobby: UgsLobby) => {
    const id = getLobbyId(lobby)
    if (!id) return
    setDetailLobbyId(id)
    setDetailData(lobby)
    setDetailError(null)
    setDetailLoading(true)
    try {
      const full = await roomsApi.getUgsLobbyDetail(id)
      setDetailData(full)
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Không thể tải chi tiết phòng.'
      setDetailError(typeof msg === 'string' ? msg : 'Không thể tải chi tiết phòng.')
    } finally {
      setDetailLoading(false)
    }
  }

  const handleCloseDetail = () => {
    setDetailLobbyId(null)
    setDetailData(null)
    setDetailError(null)
  }

  const handleConfirmForceClose = async () => {
    if (!closingLobby) return
    const id = getLobbyId(closingLobby)
    if (!id) return

    setClosingLoading(true)
    try {
      await roomsApi.forceCloseUgsLobby(id)
      setLobbies((prev) => prev.filter((item) => getLobbyId(item) !== id))
      if (detailLobbyId === id) {
        handleCloseDetail()
      }
      notify.success(
        `Đã force đóng phòng ${closingLobby.lobbyCode || closingLobby.name || id} (đã ghi audit log).`,
        'Đóng phòng thành công'
      )
      setClosingLobby(null)
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Không thể đóng phòng này.'
      notify.error(typeof msg === 'string' ? msg : 'Không thể đóng phòng này.', 'Lỗi')
    } finally {
      setClosingLoading(false)
    }
  }

  const stats = useMemo(() => {
    const total = lobbies.length
    const totalPlayers = lobbies.reduce((sum, l) => sum + getPlayerCount(l), 0)
    const full = lobbies.filter((l) => isLobbyFull(l)).length
    const waiting = total - full
    const locked = lobbies.filter((l) => Boolean(l.isPrivate || l.isLocked || l.hasPassword)).length
    return { total, totalPlayers, full, waiting, locked }
  }, [lobbies])

  const filteredLobbies = useMemo(() => {
    const q = search.trim().toLowerCase()
    return lobbies.filter((lobby) => {
      if (filter === 'FULL' && !isLobbyFull(lobby)) return false
      if (filter === 'WAITING' && isLobbyFull(lobby)) return false
      if (filter === 'LOCKED' && !(lobby.isPrivate || lobby.isLocked || lobby.hasPassword)) {
        return false
      }
      if (!q) return true
      const id = getLobbyId(lobby).toLowerCase()
      const code = (lobby.lobbyCode || '').toLowerCase()
      const name = (lobby.name || '').toLowerCase()
      const playerMatch = (lobby.players || []).some((p, i) =>
        extractPlayerName(p, i).toLowerCase().includes(q)
      )
      return id.includes(q) || code.includes(q) || name.includes(q) || playerMatch
    })
  }, [lobbies, filter, search])

  const detailDataEntries = useMemo(() => {
    if (!detailData?.data || typeof detailData.data !== 'object') return []
    return Object.entries(detailData.data)
  }, [detailData])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Phòng co-op</h2>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Quản lý phòng đang online qua UGS Lobby — xem chi tiết và force đóng phòng (có ghi Audit Log)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              autoRefresh
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-[#141a26] text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {autoRefresh ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                Tự làm mới (5s)
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Bật tự làm mới
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void loadLobbies()}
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
            onClick={() => void loadLobbies()}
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
              <p className="text-xs font-medium text-slate-400">Phòng online</p>
              <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="indigo" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Người chơi trong phòng</p>
              <p className="text-2xl font-bold text-indigo-300 mt-1">{stats.totalPlayers}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="emerald" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Phòng đủ người</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.full}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="amber" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Phòng đang chờ</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">{stats.waiting}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>
      </div>

      {/* Lobbies Table */}
      <MagicCard glowColor="indigo" intensity={3} interactive={false} className="overflow-hidden !p-0">
        <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-900/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã phòng, tên, ID..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
              />
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              Cập nhật: {new Date(lastSyncedAt).toLocaleTimeString('vi-VN')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `Tất cả (${stats.total})` },
                { id: 'FULL', label: `Đủ người (${stats.full})` },
                { id: 'WAITING', label: `Đang chờ (${stats.waiting})` },
                { id: 'LOCKED', label: `Khóa / Riêng tư (${stats.locked})` },
              ] as { id: LobbyFilter; label: string }[]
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
                <th className="px-6 py-3">Phòng / Mã</th>
                <th className="px-6 py-3">Lobby ID</th>
                <th className="px-6 py-3">Người chơi</th>
                <th className="px-6 py-3">Trạng thái</th>
                <th className="px-6 py-3">Tạo lúc</th>
                <th className="px-6 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 text-slate-300">
              {loading && lobbies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    Đang tải danh sách phòng online...
                  </td>
                </tr>
              ) : filteredLobbies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <Activity className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-300 font-medium">
                      {lobbies.length === 0
                        ? 'Hiện không có phòng UGS Lobby nào đang online'
                        : 'Không có phòng nào khớp bộ lọc'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Phòng sẽ xuất hiện ngay khi người chơi tạo lobby trong game
                    </p>
                  </td>
                </tr>
              ) : (
                filteredLobbies.map((lobby, idx) => {
                  const id = getLobbyId(lobby)
                  const count = getPlayerCount(lobby)
                  const max = lobby.maxPlayers ?? 2
                  const full = isLobbyFull(lobby)
                  const created = lobby.created || lobby.createdAt

                  return (
                    <tr
                      key={id || idx}
                      className="hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          {lobby.lobbyCode && (
                            <span className="font-mono font-bold text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded border border-amber-400/20">
                              {lobby.lobbyCode}
                            </span>
                          )}
                          <span className="font-semibold text-white">
                            {lobby.name || 'Phòng Co-op'}
                          </span>
                          {lobby.isPrivate && (
                            <span
                              title="Phòng riêng tư"
                              className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30"
                            >
                              <Lock className="w-2.5 h-2.5" />
                              Private
                            </span>
                          )}
                          {lobby.hasPassword && (
                            <span
                              title="Có mật khẩu"
                              className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30"
                            >
                              <KeyRound className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-3.5 font-mono text-[11px] text-slate-400">
                        <span title={id}>
                          {id.length > 16 ? `${id.slice(0, 14)}...` : id || '—'}
                        </span>
                      </td>

                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-white">
                            {count} / {max}
                          </span>
                          {(lobby.players || []).slice(0, 2).map((p, pIdx) => (
                            <span
                              key={p.id || p.playerId || pIdx}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-[10px] text-slate-200"
                            >
                              {(p.isHost || (lobby.hostId && (p.id === lobby.hostId || p.playerId === lobby.hostId))) && (
                                <Crown className="w-2.5 h-2.5 text-amber-400" />
                              )}
                              {extractPlayerName(p, pIdx)}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-semibold border ${
                            lobby.isLocked
                              ? 'bg-rose-500/10 text-rose-300 border-rose-500/25'
                              : full
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/25'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              lobby.isLocked
                                ? 'bg-rose-400'
                                : full
                                  ? 'bg-emerald-400 animate-pulse'
                                  : 'bg-amber-400'
                            }`}
                          />
                          {lobby.status || (lobby.isLocked ? 'Đã khóa' : full ? 'Đủ người' : 'Đang chờ')}
                        </span>
                      </td>

                      <td className="px-6 py-3.5 text-slate-400 font-mono text-[11px]">
                        {formatDateTime(created)}
                      </td>

                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => void handleOpenDetail(lobby)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200 hover:border-amber-400/50 hover:text-amber-300 text-[11px] font-bold transition-colors"
                          >
                            <Eye className="w-3 h-3" />
                            Chi tiết
                          </button>
                          <button
                            type="button"
                            onClick={() => setClosingLobby(lobby)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 hover:bg-rose-500/20 text-[11px] font-bold transition-colors"
                          >
                            <PowerOff className="w-3 h-3" />
                            Đóng phòng
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </MagicCard>

      {/* ─── LOBBY DETAIL MODAL (GET /api/admin/ugs/lobbies/{lobbyId}) ─── */}
      {detailLobbyId && (
        <div
          onClick={handleCloseDetail}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] flex flex-col bg-[#0f1320] rounded-2xl border border-white/10 shadow-2xl overflow-hidden text-slate-100"
          >
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <p className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-amber-400">
                  UGS LOBBY DETAIL
                </p>
                <h3 className="text-base font-extrabold text-white truncate mt-0.5">
                  {detailData?.name || 'Chi tiết phòng'}
                  {detailData?.lobbyCode ? ` (${detailData.lobbyCode})` : ''}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseDetail}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {detailLoading ? (
                <div className="py-12 text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-amber-400 animate-spin mx-auto" />
                  <p className="text-xs text-slate-400">Đang tải chi tiết phòng...</p>
                </div>
              ) : detailError ? (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{detailError}</span>
                </div>
              ) : null}

              {detailData && (
                <>
                  {/* Metadata Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                      <p className="text-[10px] font-mono uppercase text-slate-500">Lobby ID</p>
                      <p className="font-mono text-slate-200 mt-1 break-all">
                        {getLobbyId(detailData)}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                      <p className="text-[10px] font-mono uppercase text-slate-500">Host ID</p>
                      <p className="font-mono text-slate-200 mt-1 break-all">
                        {detailData.hostId || '—'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                      <p className="text-[10px] font-mono uppercase text-slate-500">
                        Sức chứa / Trạng thái
                      </p>
                      <p className="text-slate-200 font-semibold mt-1">
                        {getPlayerCount(detailData)} / {detailData.maxPlayers ?? 2} người ·{' '}
                        {detailData.isPrivate ? 'Riêng tư' : 'Công khai'}
                        {detailData.isLocked ? ' · Đã khóa' : ''}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                      <p className="text-[10px] font-mono uppercase text-slate-500">
                        Thời gian tạo / Cập nhật
                      </p>
                      <p className="font-mono text-slate-200 mt-1">
                        {formatDateTime(detailData.created || detailData.createdAt)}
                      </p>
                    </div>
                  </div>

                  {/* Players List */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
                      Người chơi trong phòng ({(detailData.players || []).length})
                    </h4>
                    {(detailData.players || []).length === 0 ? (
                      <p className="text-xs text-slate-500 italic">Không có dữ liệu người chơi.</p>
                    ) : (
                      <div className="space-y-2">
                        {(detailData.players || []).map((p, idx) => {
                          const pId = p.id || p.playerId || p.accountId || ''
                          const isHost =
                            Boolean(p.isHost) ||
                            (Boolean(detailData.hostId) && pId === detailData.hostId)
                          const role = extractPlayerRole(p)
                          const pDataEntries = p.data ? Object.entries(p.data) : []

                          return (
                            <div
                              key={pId || idx}
                              className="p-3.5 rounded-xl bg-white/[0.025] border border-white/10 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold text-white">
                                    {extractPlayerName(p, idx)}
                                  </span>
                                  {isHost && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-[10px] font-bold">
                                      <Crown className="w-3 h-3" /> Host
                                    </span>
                                  )}
                                  {role && (
                                    <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[10px] font-bold">
                                      {role}
                                    </span>
                                  )}
                                </div>
                                {pId && (
                                  <span className="font-mono text-[10px] text-slate-500">
                                    {pId}
                                  </span>
                                )}
                              </div>
                              {pDataEntries.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-white/5">
                                  {pDataEntries.map(([k, v]) => (
                                    <span
                                      key={k}
                                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.04] text-slate-300"
                                    >
                                      {k}: <strong className="text-white">{formatUgsValue(v)}</strong>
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

                  {/* Lobby Custom Data */}
                  {detailDataEntries.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
                        Dữ liệu phòng (UGS Data)
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {detailDataEntries.map(([key, val]) => (
                          <div
                            key={key}
                            className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.08] flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-mono text-slate-400">{key}</span>
                            <span className="font-mono font-bold text-white truncate max-w-[200px]">
                              {formatUgsValue(val)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
              {detailData && (
                <button
                  type="button"
                  onClick={() => setClosingLobby(detailData)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25 text-xs font-bold transition-colors"
                >
                  <PowerOff className="w-3.5 h-3.5" />
                  Force đóng phòng
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseDetail}
                className="ml-auto px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── FORCE CLOSE CONFIRMATION MODAL (DELETE /api/admin/ugs/lobbies/{lobbyId}) ─── */}
      {closingLobby && (
        <div
          onClick={() => !closingLoading && setClosingLobby(null)}
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#0f1320] rounded-2xl border border-white/10 shadow-2xl p-6 space-y-4 text-slate-100"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                <PowerOff className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-white">Force đóng phòng?</h3>
                <p className="text-xs font-mono text-amber-400 truncate">
                  {closingLobby.lobbyCode || closingLobby.name || getLobbyId(closingLobby)}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Thao tác này sẽ đóng cưỡng bức phòng UGS Lobby ngay lập tức và được ghi vào{' '}
              <strong className="text-white">Audit Log</strong>. Bạn có chắc muốn tiếp tục?
            </p>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={closingLoading}
                onClick={() => setClosingLobby(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/15 text-slate-200 text-xs font-bold hover:bg-white/10 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={closingLoading}
                onClick={handleConfirmForceClose}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {closingLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Đang đóng...
                  </>
                ) : (
                  'Xác nhận đóng'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
