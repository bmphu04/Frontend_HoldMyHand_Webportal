import api from '@/lib/api'
import { cachedRequest, invalidateRequestCache } from '@/lib/requestCache'
import type {
  PlayerStatsResponse,
  PlayerMatchesResponse,
  PlayerMatchDetailResponse,
  PlayerRankingMeResponse,
  RankingOverviewResponse,
  RankingPaginatedResponse,
} from '@/types'

export const gameApi = {
  getMyStats: async (forceRefresh = false): Promise<PlayerStatsResponse> => {
    if (forceRefresh) invalidateRequestCache('player:stats')
    return cachedRequest('player:stats', async () => {
      const response = await api.get<PlayerStatsResponse>('/api/game/me/stats')
      return response.data
    }, 20_000)
  },

  getMyMatches: async (params?: {
    page?: number
    limit?: number
    pageSize?: number
    status?: string
  }, forceRefresh = false): Promise<PlayerMatchesResponse> => {
    const key = `player:matches:${JSON.stringify(params ?? {})}`
    if (forceRefresh) invalidateRequestCache(key)
    return cachedRequest(key, async () => {
      const response = await api.get<PlayerMatchesResponse>('/api/game/me/matches', { params })
      return response.data
    }, 20_000)
  },

  getMatchDetail: async (id: string): Promise<PlayerMatchDetailResponse> => {
    return cachedRequest(`player:match:${id}`, async () => {
      const response = await api.get<PlayerMatchDetailResponse>(
        `/api/game/me/matches/${encodeURIComponent(id)}`
      )
      return response.data
    }, 60_000)
  },

  getRankingOverview: async (top = 3): Promise<RankingOverviewResponse> => {
    return cachedRequest(`ranking:overview:${top}`, async () => {
      const response = await api.get<RankingOverviewResponse>('/api/ranking/overview', {
        params: { top },
      })
      return response.data
    }, 20_000)
  },

  getFullGameRanking: async (params?: {
    page?: number
    limit?: number
  }): Promise<RankingPaginatedResponse> => {
    const key = `ranking:full:${JSON.stringify(params ?? {})}`
    return cachedRequest(key, async () => {
      const response = await api.get<RankingPaginatedResponse>('/api/ranking/full-game', { params })
      return response.data
    }, 20_000)
  },

  getChapterRanking: async (
    chapterIdOrScene: string,
    params?: { page?: number; limit?: number }
  ): Promise<RankingPaginatedResponse> => {
    const key = `ranking:chapter:${chapterIdOrScene}:${JSON.stringify(params ?? {})}`
    return cachedRequest(key, async () => {
      const response = await api.get<RankingPaginatedResponse>(
        `/api/ranking/chapters/${encodeURIComponent(chapterIdOrScene)}`,
        { params }
      )
      return response.data
    }, 20_000)
  },

  getMyRanking: async (forceRefresh = false): Promise<PlayerRankingMeResponse> => {
    if (forceRefresh) invalidateRequestCache('player:ranking')
    return cachedRequest('player:ranking', async () => {
      const response = await api.get<PlayerRankingMeResponse>('/api/ranking/me')
      return response.data
    }, 20_000)
  },
}
