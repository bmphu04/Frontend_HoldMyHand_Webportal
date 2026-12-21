import { useCallback, useEffect, useMemo, useState } from 'react'
import { roomsApi } from '@/api'
import { MagicCard } from '@/components/ui'
import {
  Activity,
  AlertTriangle,
  Crown,
  Eye,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import type { UgsDataValue, UgsLobbiesResponse, UgsLobby, UgsLobbyPlayer } from '@/types'

type LobbyFilter = 'ALL' | 'ISSUES' | 'PLAYING' | 'WAITING' | 'LOCKED'

function getLobbyId(lobby: UgsLobby): string {
  return String(lobby.id || lobby.lobbyId || '')
}

function mergeLobbyData(base: UgsLobby, detail: UgsLobby): UgsLobby {
  const hasConnection = Boolean(base.connection || detail.connection)
  return {
    ...base,
    ...detail,
    players: detail.players ?? base.players,
    missingPlayers: detail.missingPlayers ?? base.missingPlayers,
    connection: hasConnection
      ? {
          ...base.connection,
          ...detail.connection,
          missingPlayers:
            detail.connection?.missingPlayers ??
            base.connection?.missingPlayers,
        }
      : undefined,
  }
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

function formatUgsValue(val: UgsDataValue | string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'object') {
    if ('value' in val && val.value !== undefined) return String(val.value)
    return JSON.stringify(val)
  }
  return String(val)
}

function extractPlayerName(player: UgsLobbyPlayer, idx: number): string {
  if (player.connection?.displayName) return player.connection.displayName
  if (player.connection?.username) return player.connection.username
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
  if (player.connection?.sessionRole) return player.connection.sessionRole
  if (player.connection?.role) return player.connection.role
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

type PlayerPresence = 'connected' | 'unstable' | 'disconnected' | 'inLobby' | 'unknown'

const playerPresenceMeta: Record<
  PlayerPresence,
  { label: string; dotClass: string; badgeClass: string }
> = {
  connected: {
    label: 'Kết nối ổn định',
    dotClass: 'bg-emerald-400',
    badgeClass: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  },
  unstable: {
    label: 'Kết nối không ổn định',
    dotClass: 'bg-amber-400',
    badgeClass: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  },
  disconnected: {
    label: 'Mất kết nối',
    dotClass: 'bg-rose-400',
    badgeClass: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
  },
  inLobby: {
    label: 'Trong sảnh chờ',
    dotClass: 'bg-cyan-400',
    badgeClass: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300',
  },
  unknown: {
    label: 'Không xác định',
    dotClass: 'bg-slate-400',
    badgeClass: 'border-slate-400/30 bg-slate-400/10 text-slate-300',
  },
}

function findDataValue(
  data: UgsLobbyPlayer['data'] | UgsLobby['data'] | undefined,
  keys: string[]
): unknown {
  if (!data) return undefined
  const wanted = new Set(keys.map((key) => key.toLowerCase()))
  const entry = Object.entries(data).find(([key]) => wanted.has(key.toLowerCase()))
  if (!entry) return undefined
  const value = entry[1]
  return typeof value === 'object' && value !== null && 'value' in value ? value.value : value
}

function booleanValue(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (typeof value !== 'string') return undefined
  if (['true', '1', 'yes'].includes(value.toLowerCase())) return true
  if (['false', '0', 'no'].includes(value.toLowerCase())) return false
  return undefined
}

function getPlayerPresence(player: UgsLobbyPlayer, lobby: UgsLobby): PlayerPresence {
  const connection = player.connection || lobby.connection
  const connectionState = String(
    connection?.state ||
      connection?.status ||
      player.connectionStatus ||
      player.status ||
      player.state ||
      findDataValue(player.data, ['connectionStatus', 'connection', 'playerStatus', 'status', 'state']) ||
      ''
  ).toLowerCase()

  // The backend-computed heartbeat state is authoritative when present.
  if (connectionState === 'disconnected') return 'disconnected'
  if (connectionState === 'unstable') return 'unstable'
  if (connectionState === 'connected' || connectionState === 'healthy') return 'connected'
  if (connectionState === 'inlobby' || connectionState === 'waiting') return 'inLobby'
  if (connectionState === 'unknown') return 'unknown'

  const disconnected = booleanValue(
    player.disconnected ?? findDataValue(player.data, ['disconnected', 'isDisconnected'])
  )
  const connected = booleanValue(
    connection?.appOnline ??
      player.isConnected ??
      player.online ??
      findDataValue(player.data, ['isConnected', 'connected', 'online'])
  )

  if (player.connection?.inUgsLobby === false) return 'disconnected'

  if (
    disconnected === true ||
    connected === false ||
    ['disconnected', 'offline', 'timedout', 'timeout', 'left'].some((value) =>
      connectionState.includes(value)
    )
  ) {
    return 'disconnected'
  }

  if (connectionState.includes('reconnect')) return 'unstable'
  if (['playing', 'ingame', 'in_game', 'in-game'].some((value) => connectionState.includes(value))) return 'connected'
  if (connection?.inGame === true) return 'connected'
  if (connection?.inGame === false) return 'inLobby'

  // Older responses do not have `connection`, so keep the legacy inference as fallback only.
  const lobbyState = `${lobby.status || ''} ${String(
    findDataValue(lobby.data, ['gameState', 'status', 'state', 'campaignScene']) ?? ''
  )}`.toLowerCase()
  if (lobbyState.includes('playing') || lobbyState.includes('ingame') || lobbyState.includes('playscene')) {
    return 'connected'
  }

  const ready = booleanValue(player.ready ?? findDataValue(player.data, ['ready', 'isReady']))
  return ready === true ? 'inLobby' : 'unknown'
}

function getLobbyPlayers(lobby: UgsLobby): UgsLobbyPlayer[] {
  const players = [...(lobby.players || [])]
  const knownIds = new Set(players.map((player) => player.accountId || player.id || player.playerId).filter(Boolean))
  const missingPlayers = [
    ...(lobby.missingPlayers || []),
    ...(lobby.connection?.missingPlayers || []),
  ]
  for (const player of missingPlayers) {
    const id = player.accountId || player.id || player.playerId
    if (!id || !knownIds.has(id)) players.push(player)
  }
  return players
}

function getHeartbeatAge(player: UgsLobbyPlayer): number | null {
  const connection = player.connection
  if (!connection) return null
  const candidates = [
    connection.secondsSinceLastHeartbeat,
    connection.secondsSinceLastPing,
    connection.secondsSinceHeartbeat,
    connection.heartbeatAgeSeconds,
    connection.lastHeartbeatAgeSeconds,
    connection.lastHeartbeatSecondsAgo,
    connection.secondsSinceLastSignal,
  ]
  const value = candidates.find((candidate) => typeof candidate === 'number' && Number.isFinite(candidate))
  return typeof value === 'number' ? Math.max(0, Math.round(value)) : null
}

function lobbyHasIssues(lobby: UgsLobby): boolean {
  const status = String(lobby.connection?.status || '').toLowerCase()
  return ['unstable', 'disconnected', 'unknown'].includes(status) ||
    getLobbyPlayers(lobby).some((player) => ['unstable', 'disconnected', 'unknown'].includes(getPlayerPresence(player, lobby)))
}

function getThreshold(
  thresholds: UgsLobbiesResponse['thresholds'],
  keys: string[]
): number | null {
  if (!thresholds) return null
  const value = keys.map((key) => thresholds[key]).find((item) => typeof item === 'number')
  return typeof value === 'number' ? value : null
}

function getLobbyStatusMeta(lobby: UgsLobby): {
  label: string
  badgeClass: string
  dotClass: string
} {
  const status = String(lobby.connection?.status || '').toLowerCase()
  if (status === 'healthy') return {
    label: 'Ổn định',
    badgeClass: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
    dotClass: 'bg-emerald-400',
  }
  if (status === 'unstable') return {
    label: 'Có người đang lag',
    badgeClass: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    dotClass: 'bg-amber-400',
  }
  if (status === 'disconnected') return {
    label: 'Có người mất kết nối',
    badgeClass: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
    dotClass: 'bg-rose-400',
  }
  if (status === 'waiting') return {
    label: 'Đang chờ trong sảnh',
    badgeClass: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300',
    dotClass: 'bg-cyan-400',
  }
  return {
    label: status === 'unknown' ? 'Không tìm thấy trận' : lobby.status || 'Không xác định',
    badgeClass: 'border-slate-500/25 bg-slate-500/10 text-slate-300',
    dotClass: 'bg-slate-400',
  }
}

function getCurrentScene(lobby: UgsLobby): string {
  if (lobby.connection) return lobby.connection.currentScene || 'Chưa vào màn'
  return String(findDataValue(lobby.data, ['campaignScene', 'scene', 'currentScene']) ?? '—')
}

export default function ActiveRooms() {
  const [lobbies, setLobbies] = useState<UgsLobby[]>([])
  const [serverSummary, setServerSummary] = useState<UgsLobbiesResponse['summary']>()
  const [thresholds, setThresholds] = useState<UgsLobbiesResponse['thresholds']>()
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(Date.now())
  const [search, setSearch] = useState<string>('')
  const [filter, setFilter] = useState<LobbyFilter>('ALL')

  // Lobby Detail Modal state (the backend contract currently uses /api/admin/...)
  const [detailLobbyId, setDetailLobbyId] = useState<string | null>(null)
  const [detailData, setDetailData] = useState<UgsLobby | null>(null)
  const [detailLoading, setDetailLoading] = useState<boolean>(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const loadLobbies = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const overview = await roomsApi.getUgsLobbies()
      setLobbies(overview.lobbies)
      setServerSummary(overview.summary)
      setThresholds(overview.thresholds)
      setLastSyncedAt(Date.now())

      // Hydrate each row with the detail snapshot. The detail endpoint can contain fresher
      // heartbeat data and missingPlayers that are not present in the list snapshot yet.
      const detailResults = await Promise.allSettled(
        overview.lobbies.map((lobby) => {
          const id = getLobbyId(lobby)
          return id ? roomsApi.getUgsLobbyDetail(id) : Promise.reject(new Error('Missing lobby ID'))
        })
      )
      setLobbies((current) => current.map((lobby, index) => {
        const detailResult = detailResults[index]
        return detailResult?.status === 'fulfilled'
          ? mergeLobbyData(lobby, detailResult.value)
          : lobby
      }))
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
      setLobbies((current) => current.map((item) =>
        getLobbyId(item) === id ? mergeLobbyData(item, full) : item
      ))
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

  const stats = useMemo(() => {
    const total = lobbies.length
    const playing = serverSummary?.playing ?? lobbies.filter((lobby) => {
      const status = String(lobby.connection?.status || '').toLowerCase()
      return status === 'healthy' || status === 'unstable' || status === 'disconnected'
    }).length
    const derivedIssues = lobbies.filter(lobbyHasIssues).length
    const derivedDisconnected = lobbies.reduce((totalPlayers, lobby) =>
      totalPlayers + getLobbyPlayers(lobby).filter((player) =>
        getPlayerPresence(player, lobby) === 'disconnected'
      ).length, 0)
    const derivedUnstable = lobbies.reduce((totalPlayers, lobby) =>
      totalPlayers + getLobbyPlayers(lobby).filter((player) =>
        getPlayerPresence(player, lobby) === 'unstable'
      ).length, 0)
    const issues = Math.max(serverSummary?.lobbiesWithIssues ?? 0, derivedIssues)
    const disconnected = Math.max(serverSummary?.disconnectedPlayers ?? 0, derivedDisconnected)
    const unstable = Math.max(serverSummary?.unstablePlayers ?? 0, derivedUnstable)
    const waiting = lobbies.filter((lobby) => String(lobby.connection?.status || '').toLowerCase() === 'waiting').length
    const locked = lobbies.filter((l) => Boolean(l.isPrivate || l.isLocked || l.hasPassword)).length
    return { total, playing, issues, disconnected, unstable, waiting, locked }
  }, [lobbies, serverSummary])

  const filteredLobbies = useMemo(() => {
    const q = search.trim().toLowerCase()
    return lobbies.filter((lobby) => {
      const connectionStatus = String(lobby.connection?.status || '').toLowerCase()
      if (filter === 'ISSUES' && !lobbyHasIssues(lobby)) return false
      if (filter === 'PLAYING' && !['healthy', 'unstable', 'disconnected'].includes(connectionStatus)) return false
      if (filter === 'WAITING' && connectionStatus !== 'waiting') return false
      if (filter === 'LOCKED' && !(lobby.isPrivate || lobby.isLocked || lobby.hasPassword)) {
        return false
      }
      if (!q) return true
      const id = getLobbyId(lobby).toLowerCase()
      const code = (lobby.lobbyCode || '').toLowerCase()
      const name = (lobby.name || '').toLowerCase()
      const playerMatch = getLobbyPlayers(lobby).some((p, i) =>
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
            Theo dõi phòng UGS Lobby, phiên chơi và trạng thái kết nối của từng người chơi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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

        <MagicCard glowColor="amber" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Phòng có vấn đề</p>
              <p className="text-2xl font-bold text-amber-300 mt-1">{stats.issues}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="amber" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Người chơi đang lag</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">{stats.unstable}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
              <Wifi className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="rose" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Người chơi mất kết nối</p>
              <p className="text-2xl font-bold text-rose-400 mt-1">{stats.disconnected}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center">
              <WifiOff className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>
      </div>

      {thresholds && (
        <p className="-mt-3 text-[10px] text-slate-500">
          Heartbeat mỗi 20 giây · Cảnh báo sau{' '}
          {getThreshold(thresholds, ['unstableSeconds', 'unstableAfterSeconds', 'unstableThresholdSeconds', 'connectedSeconds']) ?? 45}s
          {' '}· Mất kết nối sau{' '}
          {getThreshold(thresholds, ['disconnectedSeconds', 'disconnectedAfterSeconds', 'disconnectedThresholdSeconds']) ?? 120}s
        </p>
      )}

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
                { id: 'ISSUES', label: `Có vấn đề (${stats.issues})` },
                { id: 'PLAYING', label: `Đang chơi (${stats.playing})` },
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
                  const created = lobby.created || lobby.createdAt
                  const roomStatus = getLobbyStatusMeta(lobby)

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
                          {getLobbyPlayers(lobby).slice(0, 2).map((p, pIdx) => {
                            const presence = getPlayerPresence(p, lobby)
                            const presenceMeta = playerPresenceMeta[presence]
                            return (
                              <span
                                key={p.id || p.playerId || pIdx}
                                title={presenceMeta.label}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-[10px] text-slate-200"
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${presenceMeta.dotClass}`} />
                                {(p.isHost || (lobby.hostId && (p.id === lobby.hostId || p.playerId === lobby.hostId))) && (
                                  <Crown className="w-2.5 h-2.5 text-amber-400" />
                                )}
                                {extractPlayerName(p, pIdx)}
                              </span>
                            )
                          })}
                        </div>
                      </td>

                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-semibold border ${roomStatus.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${roomStatus.dotClass}`} />
                          {roomStatus.label}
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
            className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#0c111c] rounded-2xl border border-white/10 shadow-2xl overflow-hidden text-slate-100"
          >
            <div className="px-5 sm:px-6 py-4 border-b border-white/10 bg-gradient-to-r from-amber-400/[0.07] to-transparent flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <p className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-amber-400">
                  Phòng co-op / Chi tiết
                </p>
                <h3 className="text-lg font-extrabold text-white truncate mt-0.5">
                  {detailData?.name || 'Chi tiết phòng'}
                  {detailData?.lobbyCode ? ` (${detailData.lobbyCode})` : ''}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {detailData && (
                  <span className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${getLobbyStatusMeta(detailData).badgeClass}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${getLobbyStatusMeta(detailData).dotClass}`} />
                    {getLobbyStatusMeta(detailData).label}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCloseDetail}
                  aria-label="Đóng chi tiết phòng"
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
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
                  {/* Room overview */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-cyan-400/[0.05] border border-cyan-400/15">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Mã phòng</p>
                      <p className="font-mono text-base font-extrabold text-cyan-300 mt-1">
                        {detailData.lobbyCode || '—'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-indigo-400/[0.05] border border-indigo-400/15">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Người chơi</p>
                      <p className="text-base font-extrabold text-white mt-1">
                        {getPlayerCount(detailData)} / {detailData.maxPlayers ?? 2}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/10">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Quyền truy cập</p>
                      <p className="font-bold text-slate-200 mt-1">
                        {detailData.isPrivate ? 'Riêng tư' : 'Công khai'}
                        {detailData.isLocked ? ' · Đã khóa' : ''}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/10">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Tạo lúc</p>
                      <p className="font-mono font-semibold text-slate-200 mt-1">
                        {formatDateTime(detailData.created || detailData.createdAt)}
                      </p>
                    </div>
                  </div>

                  {(detailData.connection !== undefined ||
                    findDataValue(detailData.data, ['campaignScene', 'scene', 'currentScene']) !== undefined ||
                    findDataValue(detailData.data, ['campaignCheckpoint', 'checkpoint']) !== undefined ||
                    findDataValue(detailData.data, ['saveName']) !== undefined) && (
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                      <h4 className="mb-3 text-xs font-bold text-slate-200">Tiến trình phiên chơi</h4>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">Session ID</p>
                          <p className="mt-1 truncate font-mono text-xs font-bold text-white" title={detailData.connection?.sessionId || undefined}>
                            {detailData.connection?.sessionId || 'Chưa có trận'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">Màn hiện tại</p>
                          <p className="mt-1 text-sm font-bold text-white">
                            {getCurrentScene(detailData)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">Checkpoint</p>
                          <p className="mt-1 text-sm font-bold text-white">
                            {String(findDataValue(detailData.data, ['campaignCheckpoint', 'checkpoint']) ?? '—')}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">Bản lưu</p>
                          <p className="mt-1 truncate text-sm font-bold text-white">
                            {String(findDataValue(detailData.data, ['saveName']) ?? '—')}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Players List */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-white">Người chơi</h4>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Theo dõi vai trò và trạng thái kết nối trong phòng
                        </p>
                      </div>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-300">
                        {getLobbyPlayers(detailData).length} người
                      </span>
                    </div>
                    {getLobbyPlayers(detailData).length === 0 ? (
                      <p className="text-xs text-slate-500 italic">Không có dữ liệu người chơi.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {getLobbyPlayers(detailData).map((p, idx) => {
                          const pId = p.id || p.playerId || p.accountId || ''
                          const isHost =
                            Boolean(p.isHost) ||
                            (Boolean(detailData.hostId) && pId === detailData.hostId)
                          const role = extractPlayerRole(p)
                          const pDataEntries = p.data ? Object.entries(p.data) : []
                          const presence = getPlayerPresence(p, detailData)
                          const presenceMeta = playerPresenceMeta[presence]
                          const playerName = extractPlayerName(p, idx)
                          const heartbeatAge = getHeartbeatAge(p)
                          const inUgsLobby = p.connection?.inUgsLobby

                          return (
                            <div
                              key={pId || idx}
                              className={`rounded-xl border p-4 ${
                                presence === 'disconnected'
                                  ? 'border-rose-400/25 bg-rose-400/[0.05]'
                                  : presence === 'unstable'
                                    ? 'border-amber-400/25 bg-amber-400/[0.04]'
                                    : 'border-white/10 bg-white/[0.025]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-3">
                                  <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-slate-700 to-slate-900 text-sm font-black text-white">
                                    {playerName.slice(0, 1).toUpperCase()}
                                    <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0c111c] ${presenceMeta.dotClass}`} />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="truncate text-sm font-extrabold text-white">
                                        {playerName}
                                      </span>
                                      {isHost && (
                                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                                          <Crown className="h-2.5 w-2.5" /> Host
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-0.5 text-[10px] text-slate-500">
                                      {role ? `Vai ${role}` : 'Chưa xác định vai'}
                                    </p>
                                  </div>
                                </div>
                                <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-bold ${presenceMeta.badgeClass}`}>
                                  {presence === 'disconnected' || presence === 'unstable' ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
                                  {presenceMeta.label}
                                </span>
                              </div>

                              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-3 text-[10px] sm:grid-cols-3">
                                <div className="min-w-0">
                                  <p className="text-slate-600">Player ID</p>
                                  <p className="mt-0.5 truncate font-mono text-slate-400" title={pId}>
                                    {pId || '—'}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-slate-600">Heartbeat gần nhất</p>
                                  <p className={`mt-0.5 font-semibold ${presence === 'disconnected' ? 'text-rose-300' : presence === 'unstable' ? 'text-amber-300' : 'text-slate-400'}`}>
                                    {heartbeatAge !== null
                                      ? `${heartbeatAge} giây trước`
                                      : presence === 'inLobby'
                                        ? 'Chưa vào trận'
                                        : '—'}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-slate-600">UGS Lobby</p>
                                  <p className={`mt-0.5 font-semibold ${inUgsLobby === false ? 'text-rose-300' : 'text-slate-400'}`}>
                                    {inUgsLobby === true ? 'Còn trong phòng' : inUgsLobby === false ? 'Đã rời phòng' : '—'}
                                  </p>
                                </div>
                              </div>

                              {pDataEntries.length > 0 && (
                                <details className="group mt-3 border-t border-white/[0.06] pt-2">
                                  <summary className="cursor-pointer select-none text-[10px] font-semibold text-slate-500 hover:text-slate-300">
                                    Xem dữ liệu kỹ thuật ({pDataEntries.length})
                                  </summary>
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {pDataEntries.map(([k, v]) => (
                                      <span
                                        key={k}
                                        className="max-w-full break-all rounded bg-white/[0.04] px-2 py-1 font-mono text-[9px] text-slate-400"
                                      >
                                        {k}: <strong className="text-slate-200">{formatUgsValue(v)}</strong>
                                      </span>
                                    ))}
                                  </div>
                                </details>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* Technical data stays available without overwhelming the main view. */}
                  <details className="group rounded-xl border border-white/[0.08] bg-white/[0.015]">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-bold text-slate-400 hover:text-slate-200">
                      <span>Dữ liệu kỹ thuật của phòng</span>
                      <span className="font-mono text-[10px] font-normal text-slate-600 group-open:hidden">
                        Nhấn để mở
                      </span>
                    </summary>
                    <div className="space-y-3 border-t border-white/[0.06] p-4">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-lg bg-white/[0.025] p-3">
                          <p className="text-[9px] uppercase tracking-wider text-slate-600">Lobby ID</p>
                          <p className="mt-1 break-all font-mono text-[10px] text-slate-300">
                            {getLobbyId(detailData) || '—'}
                          </p>
                        </div>
                        <div className="rounded-lg bg-white/[0.025] p-3">
                          <p className="text-[9px] uppercase tracking-wider text-slate-600">Host ID</p>
                          <p className="mt-1 break-all font-mono text-[10px] text-slate-300">
                            {detailData.hostId || '—'}
                          </p>
                        </div>
                      </div>
                      {detailDataEntries.length > 0 && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {detailDataEntries.map(([key, val]) => (
                            <div
                              key={key}
                              className="flex items-start justify-between gap-3 rounded-lg bg-white/[0.025] p-3 text-[10px]"
                            >
                              <span className="shrink-0 font-mono text-slate-500">{key}</span>
                              <span className="break-all text-right font-mono font-semibold text-slate-300">
                                {formatUgsValue(val)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </details>
                </>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-white/10 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={handleCloseDetail}
                className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-colors"
              >
                Quay lại
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
