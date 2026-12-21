import api from '@/lib/api'
import { cachedRequest, invalidateRequestCache } from '@/lib/requestCache'
import type {
  AdminPurchaseItem,
  AdminPurchaseSkinStat,
  AdminPurchasesResponse,
  AdminRevenueStats,
  AdminStoreStats,
  AdminTransaction,
  AdminTransactionsResponse,
  AdminWalletTransactionItem,
  AdminWalletTransactionsResponse,
  AdminWalletTypeSummary,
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

export interface AdminPurchaseFilters {
  username?: string
  accountId?: string
  skinId?: string
  role?: '' | 'Dad' | 'Child'
  from?: string
  to?: string
  page?: number
  limit?: number
}

export interface AdminWalletTransactionFilters {
  type?: '' | 'TOPUP' | 'ADJUSTMENT'
  username?: string
  accountId?: string
  packageId?: string
  status?: string
  from?: string
  to?: string
  page?: number
  limit?: number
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

  getRevenue: async (groupBy: RevenueGroupBy, forceRefresh = false): Promise<AdminRevenueStats> => {
    const key = `admin:revenue:${groupBy}`
    if (forceRefresh) invalidateRequestCache(key)
    return cachedRequest(key, async () => {
    const response = await api.get<unknown>('/api/admin/dashboard/revenue', { params: { groupBy } })
    const root = unwrap(response.data)
    const summary = isRecord(root.summary) ? root.summary : {}
    const growthPercent = isRecord(root.growthPercent) ? root.growthPercent : {}

    const rawGrowth =
      growthPercent.revenueVnd !== undefined
        ? growthPercent.revenueVnd
        : root.changePercent ?? root.percentChange ?? root.comparisonPercent
    const changePercent =
      rawGrowth === null || rawGrowth === undefined || rawGrowth === ''
        ? null
        : Number.isFinite(Number(rawGrowth))
          ? Number(rawGrowth)
          : null

    const rawTotalPlayers = summary.totalPlayers ?? root.totalPlayers
    const totalPlayers =
      rawTotalPlayers !== undefined && rawTotalPlayers !== null && Number.isFinite(Number(rawTotalPlayers))
        ? Number(rawTotalPlayers)
        : undefined

    return {
      totalRevenueVnd: asNumber(
        summary.revenueVnd ?? root.totalRevenueVnd ?? root.revenueVnd ?? root.totalRevenue
      ),
      arppu: asNumber(
        summary.arppuVnd ?? summary.arppu ?? root.arppu ?? root.averageRevenuePerPayingUser
      ),
      changePercent,
      payingUsers: asNumber(summary.payingUsers ?? root.payingUsers ?? root.payingUserCount),
      totalPlayers,
      chart: asArray<RevenuePoint>(
        root.timeseries ?? root.chart ?? root.series ?? root.periods ?? root.revenueByPeriod
      ),
      topSkins: asArray<StoreStatItem>(root.topSkins ?? root.skins),
      topPayers: asArray<TopPayer>(
        root.topSpenders ?? root.topPayers ?? root.topUsers ?? root.payers
      ),
    }
    }, 30_000)
  },

  /**
   * GET /api/admin/transactions/purchases
   * Admin skin/item purchase history with summary and bySkin ranking.
   */
  getPurchaseTransactions: async (
    filters: AdminPurchaseFilters = {}
  ): Promise<AdminPurchasesResponse> => {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    )
    const response = await api.get<unknown>('/api/admin/transactions/purchases', { params })
    const root = unwrap(response.data)
    const summary = isRecord(root.summary) ? root.summary : {}
    const items = asArray<AdminPurchaseItem>(root.items)
    const page = asNumber(root.page, filters.page ?? 1)
    const limit = asNumber(root.limit, filters.limit ?? 50)
    const total = asNumber(root.total, items.length)

    return {
      summary: {
        purchaseCount: asNumber(summary.purchaseCount, total),
        coinsSpent: asNumber(summary.coinsSpent, 0),
        uniqueBuyers: asNumber(summary.uniqueBuyers, 0),
        bySkin: asArray<AdminPurchaseSkinStat>(summary.bySkin),
      },
      page,
      limit,
      total,
      totalPages: asNumber(root.totalPages, Math.max(1, Math.ceil(total / limit))),
      items,
    }
  },

  /**
   * GET /api/admin/transactions/wallet
   * Admin wallet transactions (TOPUP & ADJUSTMENT) with revenue and coin summary.
   */
  getWalletTransactions: async (
    filters: AdminWalletTransactionFilters = {}
  ): Promise<AdminWalletTransactionsResponse> => {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    )
    const response = await api.get<unknown>('/api/admin/transactions/wallet', { params })
    const root = unwrap(response.data)
    const summary = isRecord(root.summary) ? root.summary : {}
    const items = asArray<AdminWalletTransactionItem>(root.items)
    const page = asNumber(root.page, filters.page ?? 1)
    const limit = asNumber(root.limit, filters.limit ?? 50)
    const total = asNumber(root.total, items.length)

    return {
      summary: {
        byType: isRecord(summary.byType)
          ? (summary.byType as Record<string, AdminWalletTypeSummary>)
          : undefined,
        revenueVnd: asNumber(summary.revenueVnd, 0),
        topupCount: asNumber(summary.topupCount, 0),
        payingUsers: asNumber(summary.payingUsers, 0),
        coinsIssued: asNumber(summary.coinsIssued, 0),
        coinsAdjusted: asNumber(summary.coinsAdjusted, 0),
        adjustmentCount: asNumber(summary.adjustmentCount, 0),
      },
      page,
      limit,
      total,
      totalPages: asNumber(root.totalPages, Math.max(1, Math.ceil(total / limit))),
      items,
    }
  },
}
