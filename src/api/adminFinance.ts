import api from '@/lib/api'
import type {
  AdminRevenueStats,
  AdminStoreStats,
  AdminTransaction,
  AdminTransactionsResponse,
  RevenueGroupBy,
  RevenuePoint,
  StoreStatItem,
  TopPayer,
} from '@/types'

type UnknownRecord = Record<string, unknown>

export interface AdminTransactionFilters {
  type?: string
  username?: string
  skin?: string
  package?: string
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const asNumber = (value: unknown, fallback = 0) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

const asArray = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : [])

const unwrap = (value: unknown): UnknownRecord => {
  if (!isRecord(value)) return {}
  return isRecord(value.data) ? value.data : value
}

export const adminFinanceApi = {
  getTransactions: async (
    filters: AdminTransactionFilters = {}
  ): Promise<AdminTransactionsResponse> => {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, value]) => value !== '' && value !== undefined)
    )
    const response = await api.get<unknown>('/api/admin/transactions', { params })
    const root = unwrap(response.data)
    const items = asArray<AdminTransaction>(root.items ?? root.transactions ?? root.results ?? root.data)
    const summary = isRecord(root.summary)
      ? root.summary
      : isRecord(root.totals)
        ? root.totals
        : {}
    const page = asNumber(root.page ?? root.pageNumber, filters.page ?? 1)
    const pageSize = asNumber(root.pageSize ?? root.limit, filters.pageSize ?? 20)
    const total = asNumber(root.total ?? root.totalCount, items.length)

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: asNumber(root.totalPages, Math.max(1, Math.ceil(total / pageSize))),
      summary: {
        totalTransactions: asNumber(summary.totalTransactions ?? summary.count, total),
        totalRevenueVnd: asNumber(summary.totalRevenueVnd ?? summary.totalAmountVnd ?? summary.revenueVnd),
        totalAmountVnd: asNumber(summary.totalAmountVnd ?? summary.totalRevenueVnd),
        totalTopUps: asNumber(summary.totalTopUps ?? summary.topUpCount),
        totalSkinPurchases: asNumber(summary.totalSkinPurchases ?? summary.skinPurchaseCount),
        totalCoins: asNumber(summary.totalCoins),
      },
    }
  },

  getStoreStats: async (): Promise<AdminStoreStats> => {
    const response = await api.get<unknown>('/api/admin/store/stats')
    const root = unwrap(response.data)
    return {
      skins: asArray<StoreStatItem>(root.skins ?? root.topSkins ?? root.skinStats),
      packages: asArray<StoreStatItem>(root.packages ?? root.topPackages ?? root.packageStats),
    }
  },

  getRevenue: async (groupBy: RevenueGroupBy): Promise<AdminRevenueStats> => {
    const response = await api.get<unknown>('/api/admin/dashboard/revenue', {
      params: { groupBy },
    })
    const root = unwrap(response.data)
    return {
      totalRevenueVnd: asNumber(root.totalRevenueVnd ?? root.revenueVnd ?? root.totalRevenue),
      arppu: asNumber(root.arppu ?? root.averageRevenuePerPayingUser),
      changePercent: asNumber(root.changePercent ?? root.percentChange ?? root.comparisonPercent),
      payingUsers: asNumber(root.payingUsers ?? root.payingUserCount),
      chart: asArray<RevenuePoint>(root.chart ?? root.series ?? root.periods ?? root.revenueByPeriod),
      topSkins: asArray<StoreStatItem>(root.topSkins ?? root.skins),
      topPayers: asArray<TopPayer>(root.topPayers ?? root.topUsers ?? root.payers),
    }
  },
}
