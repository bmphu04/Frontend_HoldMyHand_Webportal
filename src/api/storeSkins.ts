import api from '@/lib/api'

export type SkinRole = 'Dad' | 'Child'

export interface StoreSkin {
  skinId: string
  name: string
  role: SkinRole
  price: number
  isActive: boolean
  stock: number | null
  createdAt?: string
  updatedAt?: string
}

export interface CreateStoreSkinRequest {
  skinId: string
  name: string
  role: SkinRole
  price: number
  isActive?: boolean
  stock?: number | null
}

export interface UpdateStoreSkinRequest {
  name?: string
  price?: number
  isActive?: boolean
  stock?: number | null
}

type SkinResponse = StoreSkin | { skin: StoreSkin }
type SkinsResponse = StoreSkin[] | { skins: StoreSkin[] }

function unwrapSkin(data: SkinResponse): StoreSkin {
  return 'skin' in data ? data.skin : data
}

export const storeSkinsApi = {
  getAll: async (): Promise<StoreSkin[]> => {
    const response = await api.get<SkinsResponse>('/api/admin/store/skins')
    const skins = Array.isArray(response.data) ? response.data : response.data.skins
    return [...(skins ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  },

  getById: async (skinId: string): Promise<StoreSkin> => {
    const response = await api.get<SkinResponse>(
      `/api/admin/store/skins/${encodeURIComponent(skinId)}`
    )
    return unwrapSkin(response.data)
  },

  create: async (payload: CreateStoreSkinRequest): Promise<StoreSkin> => {
    const response = await api.post<SkinResponse>('/api/admin/store/skins', payload)
    return unwrapSkin(response.data)
  },

  update: async (skinId: string, changes: UpdateStoreSkinRequest): Promise<StoreSkin> => {
    const response = await api.put<SkinResponse>(
      `/api/admin/store/skins/${encodeURIComponent(skinId)}`,
      changes
    )
    return unwrapSkin(response.data)
  },

  hide: async (skinId: string): Promise<void> => {
    await api.delete(`/api/admin/store/skins/${encodeURIComponent(skinId)}`)
  },

  deletePermanently: async (skinId: string): Promise<void> => {
    await api.delete(`/api/admin/store/skins/${encodeURIComponent(skinId)}`, {
      params: { permanent: true },
    })
  },
}
