import api from '@/lib/api'

export type ClientLogOrder = 'asc' | 'desc'
export type ClientLogLevel = 'Log' | 'Warning' | 'Error' | 'Exception' | 'Assert'

export interface ClientLogFilters {
  level?: string
  category?: string
  event?: string
  accountId?: string
  username?: string
  search?: string
  sessionId?: string
  from?: string
  to?: string
  order?: ClientLogOrder
  page?: number
  limit?: number
}

export interface ClientLogItem {
  id: string
  sessionId: string | null
  level: ClientLogLevel
  category?: string | null
  event?: string | null
  message: string
  stackTrace: string | null
  scene: string | null
  platform: string | null
  appVersion: string | null
  loggedAt: string
  receivedAt: string
  player?: {
    accountId: string
    profileId: string
    username: string
    displayName: string
    accountRole: string
    sessionRole: 'Dad' | 'Child' | null
  } | null
}

export interface ClientLogSessionPlayer {
  accountId: string
  displayName: string
  sessionRole: 'Dad' | 'Child'
}

export interface ClientLogSession {
  sessionId: string
  lobbyCode: string
  status: string
  startedAt: string
  endedAt: string | null
  players: ClientLogSessionPlayer[]
}

export interface ClientLogsResponse {
  retentionDays: number
  session?: ClientLogSession
  items: ClientLogItem[]
  page: number
  limit: number
  total: number
  totalPages: number
  levelCounts: Record<string, number>
  categoryCounts: Record<string, number>
  dropped: number
}

type UnknownRecord = Record<string, unknown>

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const asNumber = (value: unknown, fallback = 0): number => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const unwrap = (value: unknown): UnknownRecord => {
  if (!isRecord(value)) return {}
  return isRecord(value.data) ? value.data : value
}

function normalizeCounts(value: unknown, keyName: string): Record<string, number> {
  if (Array.isArray(value)) {
    return Object.fromEntries(
      value
        .filter(isRecord)
        .map((entry) => [String(entry[keyName] ?? entry.name ?? 'Unknown'), asNumber(entry.count)])
    )
  }

  if (!isRecord(value)) return {}
  return Object.fromEntries(Object.entries(value).map(([key, count]) => [key, asNumber(count)]))
}

function normalizeResponse(data: unknown, filters: ClientLogFilters): ClientLogsResponse {
  const root = unwrap(data)
  const itemsValue = root.items ?? root.logs ?? root.results ?? root.data
  const items = Array.isArray(itemsValue) ? (itemsValue as ClientLogItem[]) : []
  const page = asNumber(root.page ?? root.pageNumber, filters.page ?? 1)
  const limit = asNumber(root.limit ?? root.pageSize, filters.limit ?? 50)
  const total = asNumber(root.total ?? root.totalCount, items.length)
  const summary = isRecord(root.summary) ? root.summary : {}
  const levelCounts = normalizeCounts(
    root.levelCounts ?? root.countsByLevel ?? root.byLevel ?? root.counts ??
      summary.levelCounts ?? summary.byLevel ?? summary.levels,
    'level'
  )
  const categoryCounts = normalizeCounts(
    root.categoryCounts ?? root.countsByCategory ?? root.byCategory ??
      summary.categoryCounts ?? summary.byCategory ?? summary.categories,
    'category'
  )

  return {
    retentionDays: asNumber(root.retentionDays, 7),
    session: isRecord(root.session) ? (root.session as unknown as ClientLogSession) : undefined,
    items,
    page,
    limit,
    total,
    totalPages: asNumber(root.totalPages, Math.max(1, Math.ceil(total / Math.max(1, limit)))),
    levelCounts,
    categoryCounts,
    dropped: asNumber(root.dropped ?? summary.dropped, 0),
  }
}

function cleanParams(filters: ClientLogFilters): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== '' && value !== undefined)
  ) as Record<string, string | number>
}

export const clientLogsApi = {
  getAll: async (filters: ClientLogFilters = {}): Promise<ClientLogsResponse> => {
    const response = await api.get<unknown>('/api/mod/logs', { params: cleanParams(filters) })
    return normalizeResponse(response.data, filters)
  },

  getBySession: async (
    sessionId: string,
    filters: Omit<ClientLogFilters, 'sessionId' | 'from' | 'to'> = {}
  ): Promise<ClientLogsResponse> => {
    const response = await api.get<unknown>(
      `/api/mod/sessions/${encodeURIComponent(sessionId)}/logs`,
      { params: cleanParams(filters) }
    )
    return normalizeResponse(response.data, filters)
  },
}
