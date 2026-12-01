import api from '@/lib/api'
import type {
  CreateCoinPackageRequest,
  UpdateCoinPackageRequest,
  WalletPackage,
} from '@/types'

type AdminPackagesRaw =
  | WalletPackage[]
  | { packages?: WalletPackage[]; items?: WalletPackage[]; data?: WalletPackage[] }

function extractPackages(raw: AdminPackagesRaw): WalletPackage[] {
  if (Array.isArray(raw)) return raw
  if (Array.isArray(raw?.packages)) return raw.packages
  if (Array.isArray(raw?.items)) return raw.items
  if (Array.isArray(raw?.data)) return raw.data
  return []
}

export const coinPackagesApi = {
  /**
   * GET /api/admin/coin-packages
   * Returns all coin packages, including hidden/inactive ones.
   */
  getAll: async (): Promise<WalletPackage[]> => {
    const response = await api.get<AdminPackagesRaw>('/api/admin/coin-packages')
    return extractPackages(response.data).sort((a, b) => a.sortOrder - b.sortOrder)
  },

  /**
   * POST /api/admin/coin-packages
   * Creates a new coin package.
   */
  create: async (data: CreateCoinPackageRequest): Promise<WalletPackage> => {
    const response = await api.post<WalletPackage>('/api/admin/coin-packages', {
      packageId: data.packageId,
      name: data.name,
      amountVnd: data.amountVnd,
      coins: data.coins,
      sortOrder: data.sortOrder,
    })
    return response.data
  },

  /**
   * PUT /api/admin/coin-packages/{packageId}
   * Updates only the changed fields (name, amountVnd, coins, sortOrder, isActive).
   */
  update: async (
    packageId: string,
    changes: UpdateCoinPackageRequest
  ): Promise<WalletPackage> => {
    const response = await api.put<WalletPackage>(
      `/api/admin/coin-packages/${encodeURIComponent(packageId)}`,
      changes
    )
    return response.data
  },

  /**
   * DELETE /api/admin/coin-packages/{packageId}
   * Hides (stops selling) a coin package.
   */
  hide: async (packageId: string): Promise<void> => {
    await api.delete(`/api/admin/coin-packages/${encodeURIComponent(packageId)}`)
  },
}
