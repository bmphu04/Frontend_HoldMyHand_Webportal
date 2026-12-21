import api, { queueApiRequest } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'
import type {
  ActiveRoom,
  AdminLiveRoom,
  AdminLiveRoomsResponse,
  UgsLobbiesResponse,
  UgsLobby,
} from '@/types'

export type LiveRoomsStreamState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected'

export interface NormalizedLiveRoomsData {
  rooms: AdminLiveRoom[]
  summary?: AdminLiveRoomsResponse['summary']
  timestamp?: string
}

export interface UgsLobbiesOverview {
  lobbies: UgsLobby[]
  summary?: UgsLobbiesResponse['summary']
  thresholds?: UgsLobbiesResponse['thresholds']
}

export function normalizeLiveRoomsPayload(
  payload: AdminLiveRoomsResponse | AdminLiveRoom[] | null | undefined
): NormalizedLiveRoomsData {
  if (!payload) return { rooms: [] }
  if (Array.isArray(payload)) return { rooms: payload }

  const timestamp = payload.timestamp || payload.serverTime
  const summary = payload.summary

  if (Array.isArray(payload.rooms)) {
    return { rooms: payload.rooms, summary, timestamp }
  }
  if (Array.isArray(payload.items)) {
    return { rooms: payload.items, summary, timestamp }
  }
  if (Array.isArray(payload.activeRooms)) {
    return { rooms: payload.activeRooms, summary, timestamp }
  }

  const combined: AdminLiveRoom[] = []
  if (Array.isArray(payload.playing)) combined.push(...payload.playing)
  if (Array.isArray(payload.waiting)) combined.push(...payload.waiting)
  return { rooms: combined, summary, timestamp }
}

function buildApiUrl(path: string): string {
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${base}${normalizedPath}`
}

export const roomsApi = {
  getActiveRooms: async (): Promise<ActiveRoom[]> => {
    const response = await queueApiRequest(() => api.get<ActiveRoom[]>('/api/admin/lobbies'))
    return response.data
  },

  /**
   * GET /api/admin/ugs/lobbies
   * List online Unity Gaming Services (UGS) lobbies.
   */
  getUgsLobbies: async (): Promise<UgsLobbiesOverview> => {
    const response = await api.get<UgsLobbiesResponse | UgsLobby[]>('/api/admin/ugs/lobbies')
    const raw = response.data
    if (Array.isArray(raw)) return { lobbies: raw }
    const lobbies = Array.isArray(raw?.lobbies)
      ? raw.lobbies
      : Array.isArray(raw?.results)
        ? raw.results
        : Array.isArray(raw?.items)
          ? raw.items
          : Array.isArray(raw?.data)
            ? raw.data
            : []
    return { lobbies, summary: raw?.summary, thresholds: raw?.thresholds }
  },

  /**
   * GET /api/admin/ugs/lobbies/{lobbyId}
   * Get detailed info for a single UGS lobby.
   */
  getUgsLobbyDetail: async (lobbyId: string): Promise<UgsLobby> => {
    const response = await api.get<unknown>(
      `/api/admin/ugs/lobbies/${encodeURIComponent(lobbyId)}`
    )
    const raw = response.data as Record<string, unknown> | null | undefined
    if (raw && typeof raw === 'object') {
      if (raw.lobby && typeof raw.lobby === 'object') return raw.lobby as UgsLobby
      if (raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)) {
        const inner = raw.data as UgsLobby
        if (inner.id || inner.lobbyId || inner.name || inner.lobbyCode) return inner
      }
    }
    return (raw ?? {}) as UgsLobby
  },

  /**
   * DELETE /api/admin/ugs/lobbies/{lobbyId}
   * Force close a UGS lobby (returns 204, writes audit log).
   */
  forceCloseUgsLobby: async (lobbyId: string): Promise<void> => {
    await api.delete(`/api/admin/ugs/lobbies/${encodeURIComponent(lobbyId)}`)
  },

  /**
   * GET /api/admin/rooms/live
   * Snapshot of currently playing and waiting co-op rooms (including stale flag).
   */
  getLiveRooms: async (): Promise<NormalizedLiveRoomsData> => {
    const response = await api.get<AdminLiveRoomsResponse | AdminLiveRoom[]>(
      '/api/admin/rooms/live'
    )
    return normalizeLiveRoomsPayload(response.data)
  },

  /**
   * GET /api/admin/rooms/live/stream (SSE via fetch with Bearer token)
   * Automatically reconnects when Vercel closes the stream (~50s) or on transient errors.
   */
  subscribeLiveRooms: (options: {
    onData: (data: NormalizedLiveRoomsData) => void
    onStateChange?: (state: LiveRoomsStreamState) => void
    onError?: (message: string) => void
  }): (() => void) => {
    let closed = false
    let controller: AbortController | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null

    const scheduleReconnect = (delayMs: number) => {
      if (closed) return
      options.onStateChange?.('reconnecting')
      if (reconnectTimer) clearTimeout(reconnectTimer)
      reconnectTimer = setTimeout(() => {
        if (!closed) {
          void connect()
        }
      }, delayMs)
    }

    const connect = async () => {
      if (closed) return
      controller = new AbortController()
      options.onStateChange?.('connecting')

      const token = useAuthStore.getState().accessToken
      if (!token) {
        options.onStateChange?.('disconnected')
        options.onError?.('Thiếu token xác thực để kết nối stream realtime.')
        return
      }

      try {
        const res = await fetch(buildApiUrl('/api/admin/rooms/live/stream'), {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'text/event-stream',
          },
          cache: 'no-store',
          signal: controller.signal,
        })

        if (res.status === 401) {
          // Try refreshing access token once, then reconnect
          try {
            await useAuthStore.getState().refreshAccessToken()
            scheduleReconnect(500)
            return
          } catch {
            options.onStateChange?.('disconnected')
            options.onError?.('Phiên đăng nhập đã hết hạn.')
            return
          }
        }

        if (!res.ok || !res.body) {
          options.onError?.(`Không thể kết nối stream realtime (HTTP ${res.status}).`)
          scheduleReconnect(3000)
          return
        }

        options.onStateChange?.('connected')

        const reader = res.body.getReader()
        const decoder = new TextDecoder('utf-8')
        let buffer = ''

        while (!closed) {
          const { value, done } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          // Normalize CRLF to LF for reliable SSE event splitting
          buffer = buffer.replace(/\r\n/g, '\n')

          let sepIdx = buffer.indexOf('\n\n')
          while (sepIdx !== -1) {
            const rawEvent = buffer.slice(0, sepIdx)
            buffer = buffer.slice(sepIdx + 2)

            const dataLines = rawEvent
              .split('\n')
              .filter((line) => line.startsWith('data:'))
              .map((line) => line.slice(5).trim())

            if (dataLines.length > 0) {
              const rawJson = dataLines.join('\n')
              if (rawJson && rawJson !== '[DONE]') {
                try {
                  const parsed = JSON.parse(rawJson)
                  options.onData(normalizeLiveRoomsPayload(parsed))
                } catch {
                  // Ignore non-JSON heartbeat/comment payloads
                }
              }
            }

            sepIdx = buffer.indexOf('\n\n')
          }
        }

        // Stream ended cleanly (e.g. Vercel ~50s limit) — reconnect seamlessly
        if (!closed) {
          scheduleReconnect(1000)
        }
      } catch (err: unknown) {
        if (closed) return
        if (err instanceof DOMException && err.name === 'AbortError') return
        scheduleReconnect(3000)
      }
    }

    void connect()

    return () => {
      closed = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      controller?.abort()
      options.onStateChange?.('disconnected')
    }
  },
}
