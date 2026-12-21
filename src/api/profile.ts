import api from '@/lib/api'
import { cachedRequest, invalidateRequestCache } from '@/lib/requestCache'
import type { ProfileResponse, UpdateProfileRequest, GameHistoryResponse } from '@/types'

export const profileApi = {
  getProfile: async (): Promise<ProfileResponse> => {
    return cachedRequest('player:profile', async () => {
      const response = await api.get<ProfileResponse>('/api/player/profile')
      return response.data
    }, 30_000)
  },

  updateProfile: async (data: UpdateProfileRequest): Promise<ProfileResponse> => {
    const response = await api.put<ProfileResponse>('/api/player/profile', data)
    invalidateRequestCache('player:profile')
    return response.data
  },

  getHistory: async (): Promise<GameHistoryResponse> => {
    return cachedRequest('player:legacy-history', async () => {
      const response = await api.get<GameHistoryResponse>('/api/player/history')
      return response.data
    }, 20_000)
  },
}
