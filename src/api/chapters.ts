import api, { queueApiRequest } from '@/lib/api'
import { cachedRequest, invalidateRequestCache } from '@/lib/requestCache'
import type { Chapter, Quest } from '@/types'

export const chaptersApi = {
  getAll: async (): Promise<Chapter[]> => {
    return cachedRequest('mod:chapters:all', async () => {
      const response = await queueApiRequest(() => api.get<Chapter[]>('/api/mod/chapters'))
      return response.data
    })
  },

  getById: async (id: string): Promise<Chapter> => {
    const response = await queueApiRequest(() => api.get<Chapter>(`/api/mod/chapters/${id}`))
    return response.data
  },

  update: async (id: string, data: Partial<Chapter>): Promise<Chapter> => {
    const response = await queueApiRequest(() => api.put<Chapter>(`/api/mod/chapters/${id}`, data))
    invalidateRequestCache('mod:chapters')
    return response.data
  },

  updateParams: async (id: string, params: Record<string, number | null>): Promise<Chapter> => {
    const response = await queueApiRequest(() =>
      api.put<Chapter>(`/api/mod/chapters/${id}`, { params }),
    )
    invalidateRequestCache('mod:chapters')
    return response.data
  },

  delete: async (id: string): Promise<void> => {
    await queueApiRequest(() => api.delete(`/api/mod/chapters/${id}`))
    invalidateRequestCache('mod:chapters')
  },

  getQuests: async (chapterId: string): Promise<Quest[]> => {
    const response = await queueApiRequest(() => api.get<Quest[]>('/api/mod/quests', { params: { chapterId } }))
    return response.data
  },
}

export const questsApi = {
  getByChapter: async (chapterId: string): Promise<Quest[]> => {
    const response = await queueApiRequest(() => api.get<Quest[]>('/api/mod/quests', { params: { chapterId } }))
    return response.data
  },

  getById: async (_chapterId: string, questId: string): Promise<Quest> => {
    const response = await queueApiRequest(() => api.get<Quest>(`/api/mod/quests/${questId}`))
    return response.data
  },
}
