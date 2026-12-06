import api, { queueApiRequest } from '@/lib/api'
import { cachedRequest, invalidateRequestCache } from '@/lib/requestCache'
import type {
  Account,
  CreateAccountRequest,
  UpdateAccountRequest,
  BanAccountRequest,
  ModActionLog,
} from '@/types'

export const accountsApi = {
  getAll: async (forceRefresh = false): Promise<Account[]> => {
    if (forceRefresh) invalidateRequestCache('admin:accounts')
    return cachedRequest('admin:accounts:all', async () => {
      const response = await queueApiRequest(() => api.get<Account[]>('/api/admin/accounts'))
      return response.data
    })
  },

  getById: async (id: string): Promise<Account> => {
    const response = await queueApiRequest(() => api.get<Account>(`/api/admin/accounts/${id}`))
    return response.data
  },

  create: async (data: CreateAccountRequest): Promise<Account> => {
    const response = await queueApiRequest(() => api.post<Account>('/api/admin/accounts', data))
    invalidateRequestCache('admin:accounts')
    return response.data
  },

  update: async (id: string, data: UpdateAccountRequest): Promise<Account> => {
    const response = await queueApiRequest(() => api.put<Account>(`/api/admin/accounts/${id}`, data))
    invalidateRequestCache('admin:accounts')
    return response.data
  },

  delete: async (id: string): Promise<void> => {
    await queueApiRequest(() => api.delete(`/api/admin/accounts/${id}`))
    invalidateRequestCache('admin:accounts')
  },

  ban: async (id: string, data: BanAccountRequest): Promise<void> => {
    await queueApiRequest(() => api.post(`/api/admin/accounts/${id}/ban`, data))
    invalidateRequestCache('admin:accounts')
    invalidateRequestCache('admin:logs')
  },

  unban: async (id: string): Promise<void> => {
    await queueApiRequest(() => api.post(`/api/admin/accounts/${id}/unban`))
    invalidateRequestCache('admin:accounts')
    invalidateRequestCache('admin:logs')
  },

  getLogs: async (forceRefresh = false): Promise<ModActionLog[]> => {
    if (forceRefresh) invalidateRequestCache('admin:logs')
    return cachedRequest('admin:logs:all', async () => {
      const response = await queueApiRequest(() => api.get<ModActionLog[]>('/api/admin/logs'))
      return response.data
    })
  },

  getActiveRooms: async (): Promise<unknown[]> => {
    const response = await queueApiRequest(() => api.get<unknown[]>('/api/admin/lobbies'))
    return response.data
  },
}
