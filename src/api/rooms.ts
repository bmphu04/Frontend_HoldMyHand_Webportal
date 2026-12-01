import api, { queueApiRequest } from '@/lib/api'
import { useAuthStore } from '@/stores'
import type { ActiveRoom, AdminLiveRoom, AdminLiveRoomsResponse } from '@/types'

export type LiveRoomsStreamState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected'

export function normalizeLiveRoomsPayload(
  payload: AdminLiveRoomsResponse | AdminLiveRoom[] | null | undefined
): { rooms: AdminLiveRoom[]; timestamp?: string } {
  if (!payload) return { rooms: [] }
  if (Array.isArray(payload)) return { rooms: payload }

  if (Array.isArray(payload.rooms)) {
    return { rooms: payload.rooms, timestamp: payload.timestamp || payload.serverTime }
  }
  if (Array.isArray(payload.items)) {
    return { rooms: payload.items, timestamp: payload.timestamp || payload.serverTime }
  }
  if (Array.isArray(payload.activeRooms)) {
    return { rooms: payload.activeRooms, timestamp: payload.timestamp || payload.serverTime }
  }

  const combined: AdminLiveRoom[] = []
  if (Array.isArray(payload.playing)) combined.push(...payload.playing)
  if (Array.isArray(payload.waiting)) combined.push(...payload.waiting)
  return { rooms: combined, timestamp: payload.timestamp || payload.serverTime }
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
   * GET /api/admin/rooms/live
   * Snapshot of currently playing and waiting co-op rooms (including stale flag).
   */
  getLiveRooms: async (): Promise<{ rooms: AdminLiveRoom[]; timestamp?: string }> => {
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
    onData: (data: { rooms: AdminLiveRoom[]; timestamp?: string }) => void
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
