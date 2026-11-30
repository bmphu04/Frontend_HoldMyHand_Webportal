import api from '@/lib/api'
import type {
  PlayerStatsResponse,
  PlayerMatchesResponse,
  PlayerMatchDetailResponse,
  PlayerRankingMeResponse,
  RankingOverviewResponse,
  RankingPaginatedResponse,
} from '@/types'

export const gameApi = {
  getMyStats: async (): Promise<PlayerStatsResponse> => {
    const response = await api.get<PlayerStatsResponse>('/api/game/me/stats')
    return response.data
  },

  getMyMatches: async (params?: {
    page?: number
    limit?: number
    pageSize?: number
    status?: string
  }): Promise<PlayerMatchesResponse> => {
    const response = await api.get<PlayerMatchesResponse>('/api/game/me/matches', {
      params,
    })
    return response.data
  },

  getMatchDetail: async (id: string): Promise<PlayerMatchDetailResponse> => {
    const response = await api.get<PlayerMatchDetailResponse>(
      `/api/game/me/matches/${encodeURIComponent(id)}`
    )
    return response.data
  },

  getRankingOverview: async (top = 3): Promise<RankingOverviewResponse> => {
    const response = await api.get<RankingOverviewResponse>('/api/ranking/overview', {
      params: { top },
    })
    return response.data
  },

  getFullGameRanking: async (params?: {
    page?: number
    limit?: number
  }): Promise<RankingPaginatedResponse> => {
    const response = await api.get<RankingPaginatedResponse>('/api/ranking/full-game', {
      params,
    })
    return response.data
  },

  getChapterRanking: async (
    chapterIdOrScene: string,
    params?: { page?: number; limit?: number }
  ): Promise<RankingPaginatedResponse> => {
    const response = await api.get<RankingPaginatedResponse>(
      `/api/ranking/chapters/${encodeURIComponent(chapterIdOrScene)}`,
      { params }
    )
    return response.data
  },

  getMyRanking: async (): Promise<PlayerRankingMeResponse> => {
    const response = await api.get<PlayerRankingMeResponse>('/api/ranking/me')
    return response.data
  },
}
