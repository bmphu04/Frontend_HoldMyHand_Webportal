import api, { queueApiRequest } from '@/lib/api'
import type {
  Achievement,
  AchievementStatDefinition,
} from '@/types'

type CollectionPayload<T> =
  | T[]
  | { items?: T[]; data?: T[]; achievements?: T[]; stats?: T[] }

function unwrapCollection<T>(
  payload: CollectionPayload<T>,
  keys: Array<'items' | 'data' | 'achievements' | 'stats'>,
): T[] {
  if (Array.isArray(payload)) return payload
  for (const key of keys) {
    const value = payload[key]
    if (Array.isArray(value)) return value
  }
  return []
}

export const achievementsApi = {
  getMine: async (): Promise<unknown> => {
    const response = await queueApiRequest(() =>
      api.get<unknown>('/api/game/me/achievements'),
    )
    return response.data
  },

  getStats: async (): Promise<AchievementStatDefinition[]> => {
    const response = await queueApiRequest(() =>
      api.get<CollectionPayload<AchievementStatDefinition>>('/api/mod/achievements/stats'),
    )
    return unwrapCollection(response.data, ['stats', 'items', 'data'])
  },

  getAll: async (): Promise<Achievement[]> => {
    const response = await queueApiRequest(() =>
      api.get<CollectionPayload<Achievement>>('/api/mod/achievements'),
    )
    return unwrapCollection(response.data, ['achievements', 'items', 'data'])
  },

  getById: async (id: string): Promise<Achievement> => {
    const response = await queueApiRequest(() =>
      api.get<Achievement>(`/api/mod/achievements/${id}`),
    )
    return response.data
  },

  create: async (payload: Record<string, unknown>): Promise<Achievement> => {
    const response = await queueApiRequest(() =>
      api.post<Achievement>('/api/mod/achievements', payload),
    )
    return response.data
  },

  update: async (id: string, payload: Record<string, unknown>): Promise<Achievement> => {
    const response = await queueApiRequest(() =>
      api.put<Achievement>(`/api/mod/achievements/${id}`, payload),
    )
    return response.data
  },

  delete: async (id: string): Promise<void> => {
    await queueApiRequest(() => api.delete(`/api/mod/achievements/${id}`))
  },

}
