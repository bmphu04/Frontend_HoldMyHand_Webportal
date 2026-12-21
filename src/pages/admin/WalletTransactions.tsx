import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import {
  BadgeDollarSign,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coins,
  Filter,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { adminFinanceApi, type AdminWalletTransactionFilters } from '@/api'
import { MagicCard } from '@/components/ui'
import type { AdminWalletTransactionItem, AdminWalletTransactionsResponse } from '@/types'
import { openDatePicker } from '@/utils/datePicker'

type RevenuePeriodView = 'week' | 'month' | 'year'

function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getPeriodRanges() {
  const now = new Date()
  const today = toYmd(now)

  const jsDay = now.getDay()
  const diffToMon = jsDay === 0 ? -6 : 1 - jsDay
  const weekStartDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon)

  const monthStartDate = new Date(now.getFullYear(), now.getMonth(), 1)
  const yearStartDate = new Date(now.getFullYear(), 0, 1)
  const yearEndDate = new Date(now.getFullYear(), 11, 31)

  return {
    year: now.getFullYear(),
    weekFrom: toYmd(weekStartDate),
    monthFrom: toYmd(monthStartDate),
    yearFrom: toYmd(yearStartDate),
    yearTo: toYmd(yearEndDate),
    today,
  }
}

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}tr`
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000).toLocaleString('vi-VN')}k`
  }
  return `${value}`
}

const PAGE_LIMIT = 50

const EMPTY_FILTERS: AdminWalletTransactionFilters = {
  type: '',
  username: '',
  accountId: '',
  packageId: '',
  status: '',
  from: '',
  to: '',
}

function formatVnd(value?: number | null): string {
  if (value === null || value === undefined) return '—'
  return `${Math.round(value).toLocaleString('vi-VN')} ₫`
}

function formatDateTime(value?: string): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function WalletTransactions() {
  const [draft, setDraft] = useState<AdminWalletTransactionFilters>(EMPTY_FILTERS)
  const [filters, setFilters] = useState<AdminWalletTransactionFilters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<AdminWalletTransactionsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Period Revenue Dashboard state (Week / Month / Year)
  const [periodView, setPeriodView] = useState<RevenuePeriodView>('month')
  const [periodLoading, setPeriodLoading] = useState(true)
  const [periodData, setPeriodData] = useState<{
    weekRevenue: number
    weekCount: number
    monthRevenue: number
    monthCount: number
    yearRevenue: number
    yearCount: number
    weekItems: AdminWalletTransactionItem[]
    yearItems: AdminWalletTransactionItem[]
  }>({
    weekRevenue: 0,
    weekCount: 0,
    monthRevenue: 0,
    monthCount: 0,
    yearRevenue: 0,
    yearCount: 0,
    weekItems: [],
    yearItems: [],
  })

  const loadPeriodRevenue = useCallback(async () => {
    setPeriodLoading(true)
    const ranges = getPeriodRanges()
    try {
      const [weekRes, monthRes, yearRes] = await Promise.all([
        adminFinanceApi.getWalletTransactions({
          type: 'TOPUP',
          from: ranges.weekFrom,
          to: ranges.today,
          page: 1,
          limit: 200,
        }),
        adminFinanceApi.getWalletTransactions({
          type: 'TOPUP',
          from: ranges.monthFrom,
          to: ranges.today,
          page: 1,
          limit: 50,
        }),
        adminFinanceApi.getWalletTransactions({
          type: 'TOPUP',
          from: ranges.yearFrom,
          to: ranges.yearTo,
          page: 1,
          limit: 200,
        }),
      ])

      setPeriodData({
        weekRevenue: weekRes.summary.revenueVnd,
        weekCount: weekRes.summary.topupCount,
        monthRevenue: monthRes.summary.revenueVnd,
        monthCount: monthRes.summary.topupCount,
        yearRevenue: yearRes.summary.revenueVnd,
        yearCount: yearRes.summary.topupCount,
        weekItems: weekRes.items,
        yearItems: yearRes.items,
      })
    } catch {
      // Keep previous values if period revenue fails
    } finally {
      setPeriodLoading(false)
    }
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminFinanceApi.getWalletTransactions({
        ...filters,
        page,
        limit: PAGE_LIMIT,
      })
      setResult(res)
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || 'Không thể tải danh sách giao dịch ví.'
      setError(typeof msg === 'string' ? msg : 'Không thể tải danh sách giao dịch ví.')
    } finally {
      setLoading(false)
    }
  }, [filters, page])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    void loadPeriodRevenue()
  }, [loadPeriodRevenue])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (draft.from && draft.to && draft.from > draft.to) {
      setError('Ngày bắt đầu không được lớn hơn ngày kết thúc.')
      return
    }
    setPage(1)
    setFilters({ ...draft })
  }

  const handleReset = () => {
    setDraft(EMPTY_FILTERS)
    setFilters(EMPTY_FILTERS)
    setPage(1)
  }

  const summary = result?.summary
  const items = useMemo(() => result?.items ?? [], [result?.items])
  const totalPages = Math.max(1, result?.totalPages ?? 1)

  const periodChart = useMemo(() => {
    const currentYear = new Date().getFullYear()

    if (periodView === 'week') {
      const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
      const buckets = labels.map((label) => ({ label, value: 0, count: 0 }))
      periodData.weekItems.forEach((tx) => {
        if (!tx.createdAt) return
        const d = new Date(tx.createdAt)
        if (Number.isNaN(d.getTime())) return
        const idx = d.getDay() === 0 ? 6 : d.getDay() - 1
        buckets[idx].value += tx.amountVnd ?? 0
        buckets[idx].count += 1
      })
      const max = Math.max(1, ...buckets.map((b) => b.value))
      return {
        title: 'Thu nhập 7 ngày trong tuần này',
        buckets,
        max,
      }
    }

    if (periodView === 'month') {
      const buckets = Array.from({ length: 12 }, (_, idx) => ({
        label: `Th${idx + 1}`,
        value: 0,
        count: 0,
      }))
      periodData.yearItems.forEach((tx) => {
        if (!tx.createdAt) return
        const d = new Date(tx.createdAt)
        if (Number.isNaN(d.getTime()) || d.getFullYear() !== currentYear) return
        const mIdx = d.getMonth()
        buckets[mIdx].value += tx.amountVnd ?? 0
        buckets[mIdx].count += 1
      })
      const max = Math.max(1, ...buckets.map((b) => b.value))
      return {
        title: `Thu nhập theo 12 tháng năm ${currentYear}`,
        buckets,
        max,
      }
    }

    // Yearly view: combine all known items by year, ensuring current year uses exact server summary
    const yearMap = new Map<number, { value: number; count: number }>()
    yearMap.set(currentYear, {
      value: periodData.yearRevenue,
      count: periodData.yearCount,
    })
    items.forEach((tx) => {
      if (tx.type !== 'TOPUP' || !tx.createdAt) return
      const d = new Date(tx.createdAt)
      if (Number.isNaN(d.getTime())) return
      const y = d.getFullYear()
      if (y === currentYear) return
      const cur = yearMap.get(y) || { value: 0, count: 0 }
      cur.value += tx.amountVnd ?? 0
      cur.count += 1
      yearMap.set(y, cur)
    })

    const sortedYears = Array.from(yearMap.entries()).sort((a, b) => a[0] - b[0])
    const buckets = sortedYears.map(([yr, info]) => ({
      label: `Năm ${yr}`,
      value: info.value,
      count: info.count,
    }))
    const max = Math.max(1, ...buckets.map((b) => b.value))
    return {
      title: 'Tổng thu nhập theo năm',
      buckets,
      max,
    }
  }, [periodView, periodData, items])

  const applyQuickPeriodFilter = (view: RevenuePeriodView) => {
    const ranges = getPeriodRanges()
    const from =
      view === 'week'
        ? ranges.weekFrom
        : view === 'month'
          ? ranges.monthFrom
          : ranges.yearFrom
    const to = view === 'year' ? ranges.yearTo : ranges.today
    const next: AdminWalletTransactionFilters = {
      ...draft,
      type: 'TOPUP',
      from,
      to,
    }
    setPeriodView(view)
    setDraft(next)
    setFilters(next)
    setPage(1)
  }

  const analytics = useMemo(() => {
    const topupStats = summary?.byType?.TOPUP ?? {
      count: summary?.topupCount ?? 0,
      coins: summary?.coinsIssued ?? 0,
      amountVnd: summary?.revenueVnd ?? 0,
      uniqueAccounts: summary?.payingUsers ?? 0,
    }
    const avgTopupVnd =
      topupStats.count > 0 ? Math.round(topupStats.amountVnd / topupStats.count) : 0
    const arppuVnd =
      topupStats.uniqueAccounts > 0
        ? Math.round(topupStats.amountVnd / topupStats.uniqueAccounts)
        : 0

    // Aggregate top packages from loaded items
    const pkgMap = new Map<
      string,
      { packageId: string; count: number; amountVnd: number; coins: number }
    >()
    items.forEach((tx) => {
      if (tx.type !== 'TOPUP' || !tx.packageId) return
      const existing = pkgMap.get(tx.packageId) || {
        packageId: tx.packageId,
        count: 0,
        amountVnd: 0,
        coins: 0,
      }
      existing.count += 1
      existing.amountVnd += tx.amountVnd ?? 0
      existing.coins += tx.amount ?? 0
      pkgMap.set(tx.packageId, existing)
    })
    const topPackages = Array.from(pkgMap.values()).sort(
      (a, b) => b.amountVnd - a.amountVnd || b.count - a.count
    )
    const maxPkgVnd = Math.max(1, ...topPackages.map((p) => p.amountVnd))

    return {
      topupStats,
      avgTopupVnd,
      arppuVnd,
      topPackages,
      maxPkgVnd,
    }
  }, [summary, items])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Giao dịch trong ví
          </h2>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Theo dõi giao dịch nạp tiền (TOPUP) và điều chỉnh số dư bởi Admin (ADJUSTMENT)
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadData()
            void loadPeriodRevenue()
          }}
          disabled={loading || periodLoading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#141a26] border border-slate-800 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-[#1a2232] transition-colors disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading || periodLoading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MagicCard glowColor="emerald" interactive={false} className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Doanh thu VND</span>
            <BadgeDollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-300">
            {formatVnd(summary?.revenueVnd ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {(summary?.topupCount ?? 0).toLocaleString('vi-VN')} lượt nạp tiền
          </p>
        </MagicCard>

        <MagicCard glowColor="cyan" interactive={false} className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Người nạp</span>
            <Users className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {(summary?.payingUsers ?? 0).toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">Tài khoản đã nạp gói</p>
        </MagicCard>

        <MagicCard glowColor="amber" interactive={false} className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Coins phát hành (Nạp)</span>
            <Coins className="w-4 h-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-300">
            {(summary?.coinsIssued ?? 0).toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">Tổng Coins từ giao dịch TOPUP</p>
        </MagicCard>
      </div>

      {/* Period Revenue Dashboard: Week / Month / Year */}
      <div className="rounded-xl bg-[#0d111a]/90 border border-slate-800/80 p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-slate-400" />
              Thu nhập theo Tuần · Tháng · Năm
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{periodChart.title}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'week', label: 'Theo tuần' },
                { id: 'month', label: 'Theo tháng' },
                { id: 'year', label: 'Theo năm' },
              ] as { id: RevenuePeriodView; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriodView(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  periodView === tab.id
                    ? 'bg-amber-400/15 border border-amber-400/40 text-amber-300'
                    : 'bg-white/[0.03] border border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Period Summary Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: 'week' as RevenuePeriodView,
              label: 'Thu nhập tuần này',
              revenue: periodData.weekRevenue,
              count: periodData.weekCount,
            },
            {
              id: 'month' as RevenuePeriodView,
              label: 'Thu nhập tháng này',
              revenue: periodData.monthRevenue,
              count: periodData.monthCount,
            },
            {
              id: 'year' as RevenuePeriodView,
              label: `Thu nhập năm ${new Date().getFullYear()}`,
              revenue: periodData.yearRevenue,
              count: periodData.yearCount,
            },
          ].map((tile) => {
            const active = periodView === tile.id
            return (
              <div
                key={tile.id}
                onClick={() => setPeriodView(tile.id)}
                className={`cursor-pointer rounded-lg p-3.5 border transition-colors ${
                  active
                    ? 'bg-white/[0.05] border-amber-400/40'
                    : 'bg-white/[0.02] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    {tile.label}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      applyQuickPeriodFilter(tile.id)
                    }}
                    className="text-[10px] font-semibold text-slate-300 hover:text-amber-300 hover:underline"
                  >
                    Lọc bảng
                  </button>
                </div>
                <p className="mt-1.5 text-xl font-bold text-white font-mono">
                  {periodLoading ? '…' : formatVnd(tile.revenue)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {tile.count.toLocaleString('vi-VN')} lượt nạp tiền
                </p>
              </div>
            )
          })}
        </div>

        {/* Vertical Period Bar Chart */}
        <div className="pt-2">
          <div className="flex h-44 items-end gap-2 sm:gap-3 overflow-x-auto border-b border-slate-800 pb-1">
            {periodChart.buckets.map((bucket) => {
              const pct =
                bucket.value > 0
                  ? Math.max(10, Math.round((bucket.value / periodChart.max) * 100))
                  : 3
              return (
                <div
                  key={bucket.label}
                  className="group flex h-full min-w-[44px] flex-1 flex-col justify-end"
                  title={`${bucket.label}: ${formatVnd(bucket.value)} (${bucket.count} lượt)`}
                >
                  <div className="relative flex min-h-0 flex-1 flex-col items-center justify-end gap-1">
                    {bucket.value > 0 && (
                      <span className="text-[10px] font-mono font-semibold text-slate-300 whitespace-nowrap">
                        {formatCompactVnd(bucket.value)}
                      </span>
                    )}
                    <div
                      className={`w-full max-w-10 rounded-t transition-colors duration-300 ${
                        bucket.value > 0
                          ? 'bg-amber-400/75 group-hover:bg-amber-400'
                          : 'bg-slate-800/80'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="block pt-1.5 text-center text-[10px] font-mono text-slate-500 whitespace-nowrap">
                    {bucket.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Dashboard Analytics Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: TOPUP Overview */}
        <MagicCard glowColor="emerald" interactive={false} className="xl:col-span-5 p-5 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              Tổng quan nạp tiền (TOPUP)
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Hiệu suất nạp tiền theo bộ lọc hiện tại
            </p>

            <div className="mt-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-300">Giao dịch nạp thành công</span>
                <span className="font-mono font-bold text-white">
                  {analytics.topupStats.uniqueAccounts} người nạp
                </span>
              </div>
              <p className="text-xl font-extrabold text-white font-mono">
                {formatVnd(analytics.topupStats.amountVnd)}
              </p>
              <p className="text-xs text-emerald-200/80 font-mono">
                {analytics.topupStats.count.toLocaleString('vi-VN')} lượt · +
                {analytics.topupStats.coins.toLocaleString('vi-VN')} Coins
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10">
            <div>
              <p className="text-[11px] text-slate-400">Giá trị nạp TB / lượt</p>
              <p className="text-lg font-extrabold text-emerald-300 font-mono mt-0.5">
                {formatVnd(analytics.avgTopupVnd)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">ARPPU kỳ đang lọc</p>
              <p className="text-lg font-extrabold text-amber-300 font-mono mt-0.5">
                {formatVnd(analytics.arppuVnd)}
              </p>
            </div>
          </div>
        </MagicCard>

        {/* Right: Top Packages Chart */}
        <div className="xl:col-span-7 rounded-xl bg-[#0d111a]/90 border border-slate-800/80 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-slate-400" />
                Biểu đồ doanh thu theo Gói nạp
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Tổng hợp từ các giao dịch TOPUP trên trang hiện tại (bấm để lọc theo gói)
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              {analytics.topPackages.length} gói
            </span>
          </div>

          {analytics.topPackages.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500">
              Chưa có giao dịch TOPUP theo gói nạp để hiển thị biểu đồ.
            </div>
          ) : (
            <div className="space-y-3.5">
              {analytics.topPackages.slice(0, 6).map((pkg, idx) => {
                const widthPct = Math.max(
                  10,
                  Math.round((pkg.amountVnd / analytics.maxPkgVnd) * 100)
                )
                return (
                  <button
                    key={pkg.packageId}
                    type="button"
                    onClick={() => {
                      const next: AdminWalletTransactionFilters = {
                        ...draft,
                        type: 'TOPUP',
                        packageId: pkg.packageId,
                      }
                      setDraft(next)
                      setFilters(next)
                      setPage(1)
                    }}
                    className="w-full text-left group space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-semibold text-slate-500">#{idx + 1}</span>
                        <span className="font-mono font-semibold text-slate-200 group-hover:text-white transition-colors">
                          {pkg.packageId}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          ({pkg.count} lượt)
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        <strong className="text-slate-100">{formatVnd(pkg.amountVnd)}</strong> ·{' '}
                        <span className="text-amber-300/90">
                          +{pkg.coins.toLocaleString('vi-VN')} Coins
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400/75 group-hover:bg-amber-400 transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filter Form */}
      <MagicCard interactive={false} className="p-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <Filter className="w-3.5 h-3.5 text-amber-400" />
            Bộ lọc giao dịch ví
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
            <select
              value={draft.type ?? ''}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  type: e.target.value as AdminWalletTransactionFilters['type'],
                }))
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-400/60"
            >
              <option value="">Tất cả loại GD</option>
              <option value="TOPUP">TOPUP (Nạp tiền)</option>
              <option value="ADJUSTMENT">ADJUSTMENT (Điều chỉnh)</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={draft.username ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, username: e.target.value }))}
                placeholder="Username..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
              />
            </div>

            <input
              type="text"
              value={draft.accountId ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, accountId: e.target.value }))}
              placeholder="Account ID..."
              className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />

            <input
              type="text"
              value={draft.packageId ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, packageId: e.target.value }))}
              placeholder="Gói nạp (vd: vnd_50000)"
              className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />

            <select
              value={draft.status ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-400/60"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="PENDING">PENDING</option>
              <option value="FAILED">FAILED</option>
            </select>

            <input
              type="date"
              onClick={(e) => openDatePicker(e.currentTarget)}
              value={draft.from ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
              aria-label="Từ ngày"
              className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-400/60"
            />

            <input
              type="date"
              onClick={(e) => openDatePicker(e.currentTarget)}
              value={draft.to ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
              aria-label="Đến ngày"
              className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-400/60"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              Áp dụng lọc
            </button>
          </div>
        </form>
      </MagicCard>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Wallet Transactions Table */}
      <MagicCard glowColor="emerald" interactive={false} className="overflow-hidden !p-0">
        <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-900/40 flex items-center justify-between">
          <h3 className="font-bold text-white text-sm flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-400" />
            Danh sách giao dịch ví ({result?.total ?? 0})
          </h3>
          <span className="text-[11px] font-mono text-slate-400">
            Trang {result?.page ?? page} / {totalPages}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-[11px] uppercase bg-slate-900/30">
                <th className="px-5 py-3">Mã GD</th>
                <th className="px-5 py-3">Loại</th>
                <th className="px-5 py-3">Người chơi</th>
                <th className="px-5 py-3">Gói nạp / Lý do</th>
                <th className="px-5 py-3 text-right">Coins</th>
                <th className="px-5 py-3 text-right">Số tiền VND</th>
                <th className="px-5 py-3 text-right">Số dư sau</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 text-slate-300">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-slate-500">
                    Đang tải giao dịch ví...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-14 text-center text-slate-500">
                    Không có giao dịch ví nào phù hợp.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isTopup = item.type === 'TOPUP'
                  const adminName =
                    typeof item.admin === 'string'
                      ? item.admin
                      : item.admin?.displayName || item.admin?.username || null

                  return (
                    <tr
                      key={item.transactionId}
                      className="hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-mono text-[11px] text-slate-400">
                        <span title={item.transactionId}>
                          {item.transactionId.length > 12
                            ? `${item.transactionId.slice(0, 10)}...`
                            : item.transactionId}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isTopup
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                              : 'bg-amber-500/10 text-amber-300 border-amber-500/25'
                          }`}
                        >
                          {isTopup ? 'TOPUP' : item.type}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-white">
                          {item.account?.displayName || item.account?.username || '—'}
                        </p>
                        {item.account?.username && (
                          <p className="text-[10px] font-mono text-slate-500">
                            @{item.account.username}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {item.packageId ? (
                          <span className="font-mono font-bold text-amber-300 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20">
                            {item.packageId}
                          </span>
                        ) : (
                          <div>
                            <p className="text-slate-200">{item.reason || '—'}</p>
                            {adminName && (
                              <p className="text-[10px] text-slate-500">Bởi: {adminName}</p>
                            )}
                          </div>
                        )}
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-mono font-extrabold ${
                          item.amount >= 0 ? 'text-emerald-300' : 'text-rose-400'
                        }`}
                      >
                        {item.amount > 0 ? `+${item.amount.toLocaleString('vi-VN')}` : item.amount.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-white">
                        {item.amountVnd ? formatVnd(item.amountVnd) : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-300">
                        {item.balanceAfter != null
                          ? item.balanceAfter.toLocaleString('vi-VN')
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            item.status === 'COMPLETED'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                              : item.status === 'FAILED'
                                ? 'bg-rose-500/10 text-rose-300 border-rose-500/25'
                                : 'bg-amber-500/10 text-amber-300 border-amber-500/25'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {formatDateTime(item.createdAt)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-6 py-3.5 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
            <span>
              Tổng <strong className="text-white">{result?.total ?? 0}</strong> giao dịch
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Trước
              </button>
              <span className="font-mono px-2">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 disabled:opacity-40"
              >
                Sau
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </MagicCard>
    </div>
  )
}
