import api, { queueApiRequest } from '@/lib/api'
import { cachedRequest, invalidateRequestCache } from '@/lib/requestCache'
import type { Quest, PaginatedResponse } from '@/types'

export const questsApi = {
  getAllForLevelParams: async (): Promise<Quest[]> => {
    return cachedRequest('mod:quests:level-params', async () => {
      const response = await queueApiRequest(() => api.get<Quest[]>('/api/mod/quests'))
      return response.data
    })
  },

  getAll: async (params?: {
    page?: number
    pageSize?: number
    chapterId?: string
    difficulty?: string
  }): Promise<PaginatedResponse<Quest>> => {
    const key = `mod:quests:all:${JSON.stringify(params ?? {})}`
    return cachedRequest(key, async () => {
      const response = await queueApiRequest(() =>
        api.get<PaginatedResponse<Quest>>('/api/mod/quests', { params }),
      )
      return response.data
    })
  },

  getById: async (id: string): Promise<Quest> => {
    const response = await queueApiRequest(() => api.get<Quest>(`/api/mod/quests/${id}`))
    return response.data
  },

  create: async (data: Omit<Quest, 'id' | 'isCompleted'>): Promise<Quest> => {
    const response = await queueApiRequest(() => api.post<Quest>('/api/mod/quests', data))
    invalidateRequestCache('mod:quests')
    return response.data
  },

  update: async (id: string, data: Partial<Quest>): Promise<Quest> => {
    const response = await queueApiRequest(() => api.put<Quest>(`/api/mod/quests/${id}`, data))
    invalidateRequestCache('mod:quests')
    return response.data
  },

  updateParams: async (id: string, params: Record<string, number | null>): Promise<Quest> => {
    const response = await queueApiRequest(() =>
      api.put<Quest>(`/api/mod/quests/${id}`, { params }),
    )
    invalidateRequestCache('mod:quests')
    return response.data
  },

  delete: async (id: string): Promise<void> => {
    await queueApiRequest(() => api.delete(`/api/mod/quests/${id}`))
    invalidateRequestCache('mod:quests')
  },

  getByChapter: async (chapterId: string): Promise<Quest[]> => {
    const response = await queueApiRequest(() =>
      api.get<Quest[]>('/api/mod/quests', { params: { chapterId } }),
    )
    return response.data
  },
}
