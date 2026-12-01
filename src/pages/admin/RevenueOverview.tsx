import { useMemo } from 'react'
import { ArrowDownRight, ArrowUpRight, BadgeDollarSign, RefreshCw, Users } from 'lucide-react'
import { MagicCard } from '@/components/ui'
import type { AdminRevenueStats, RevenueGroupBy } from '@/types'

const formatVnd = (value: number) => `${Math.round(value).toLocaleString('vi-VN')} ₫`

const pointValue = (point: AdminRevenueStats['chart'][number]) =>
  Number(point.revenueVnd ?? point.revenue ?? point.amountVnd ?? 0)

const pointLabel = (point: AdminRevenueStats['chart'][number]) =>
  point.period ?? point.label ?? point.date ?? '—'

interface RevenueOverviewProps {
  groupBy: RevenueGroupBy
  onGroupByChange: (next: RevenueGroupBy) => void
  data: AdminRevenueStats | null
  loading: boolean
  error: string
  onRefresh: () => void
}

export default function RevenueOverview({
  groupBy,
  onGroupByChange,
  data,
  loading,
  error,
  onRefresh,
}: RevenueOverviewProps) {
  const visibleChart = useMemo(() => {
    const points = data?.chart ?? []
    return groupBy === 'day' ? points.slice(-7) : points
  }, [data, groupBy])

  const maxRevenue = useMemo(
    () => Math.max(1, ...visibleChart.map(pointValue)),
    [visibleChart]
  )

  const change = data?.changePercent ?? null
  const ChangeIcon = change !== null && change < 0 ? ArrowDownRight : ArrowUpRight

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-white">Doanh thu &amp; cửa hàng</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Dữ liệu thanh toán thực tế từ hệ thống (mặc định 30 ngày gần nhất)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={groupBy}
            onChange={(event) => onGroupByChange(event.target.value as RevenueGroupBy)}
            className="rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs text-slate-200 outline-none focus:border-amber-400"
          >
            <option value="day">Theo ngày</option>
            <option value="week">Theo tuần</option>
            <option value="month">Theo tháng</option>
          </select>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-lg border border-slate-700 bg-[#111827] p-2 text-slate-300 hover:text-white disabled:opacity-50"
            aria-label="Làm mới doanh thu"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <MagicCard glowColor="amber" interactive={false} className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Doanh thu VND</span>
                <BadgeDollarSign className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-white">
                {loading && !data ? '…' : formatVnd(data?.totalRevenueVnd ?? 0)}
              </p>
              {change === null ? (
                <p className="mt-1 text-xs text-slate-500">— so với kỳ trước</p>
              ) : (
                <p
                  className={`mt-1 flex items-center gap-1 text-xs ${
                    change >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  <ChangeIcon className="h-3.5 w-3.5" />
                  {Math.abs(change).toLocaleString('vi-VN')}% so với kỳ trước
                </p>
              )}
            </MagicCard>

            <MagicCard glowColor="cyan" interactive={false} className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>ARPPU</span>
                <Users className="h-4 w-4 text-cyan-400" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-white">
                {formatVnd(data?.arppu ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Trung bình mỗi người trả phí</p>
            </MagicCard>

            <MagicCard glowColor="emerald" interactive={false} className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Người chơi trả phí</span>
                <Users className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-white">
                {(data?.payingUsers ?? 0).toLocaleString('vi-VN')}
              </p>
              <p className="mt-1 text-xs text-slate-500">Trong kỳ đang xem</p>
            </MagicCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
            <MagicCard interactive={false} className="min-w-0 p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">Biểu đồ doanh thu</h4>
                <span className="text-[11px] text-slate-400">
                  {groupBy === 'month'
                    ? 'Theo tháng'
                    : groupBy === 'week'
                      ? 'Theo tuần'
                      : '7 ngày gần nhất'}
                </span>
              </div>
              {visibleChart.length ? (
                <div className="mt-5 flex h-56 items-end gap-3 overflow-x-auto border-b border-slate-700/60 pb-1">
                  {visibleChart.map((point, index) => {
                    const value = pointValue(point)
                    const pct = value > 0 ? Math.max(8, (value / maxRevenue) * 100) : 2
                    return (
                      <div
                        key={`${pointLabel(point)}-${index}`}
                        className="group flex h-full min-w-[64px] flex-1 flex-col justify-end"
                      >
                        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-end gap-1">
                          {value > 0 && (
                            <span className="text-[10px] font-mono font-semibold text-amber-300 whitespace-nowrap">
                              {Math.round(value / 1000).toLocaleString('vi-VN')}k
                            </span>
                          )}
                          <div
                            className={`w-full max-w-14 rounded-t-md transition-opacity group-hover:opacity-85 ${
                              value > 0
                                ? 'bg-gradient-to-t from-amber-600 to-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.3)]'
                                : 'bg-slate-700/50'
                            }`}
                            style={{ height: `${pct}%` }}
                            title={`${pointLabel(point)}: ${formatVnd(value)}`}
                          />
                        </div>
                        <span
                          className="block pt-1.5 text-center text-[10px] font-mono text-slate-400 truncate"
                          title={pointLabel(point)}
                        >
                          {pointLabel(point)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="flex h-56 items-center justify-center text-sm text-slate-500">
                  Chưa có dữ liệu trong kỳ
                </div>
              )}
            </MagicCard>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <MagicCard glowColor="indigo" interactive={false} className="p-4">
                <h4 className="text-sm font-semibold text-white">Top skin</h4>
                <div className="mt-3 space-y-2">
                  {(data?.topSkins ?? []).slice(0, 4).map((item, index) => (
                    <div
                      key={item.skinId ?? item.id ?? index}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="truncate text-slate-300">
                        {index + 1}. {item.name ?? item.skinName ?? item.skinId ?? 'Skin'}
                      </span>
                      <span className="font-semibold text-indigo-300">
                        {item.purchases ?? item.purchaseCount ?? item.count ?? item.quantity ?? 0} lượt
                      </span>
                    </div>
                  ))}
                  {!data?.topSkins.length && (
                    <p className="text-xs text-slate-500">Chưa có lượt mua</p>
                  )}
                </div>
              </MagicCard>

              <MagicCard glowColor="emerald" interactive={false} className="p-4">
                <h4 className="text-sm font-semibold text-white">Top người nạp</h4>
                <div className="mt-3 space-y-2">
                  {(data?.topPayers ?? []).slice(0, 4).map((payer, index) => (
                    <div
                      key={`${payer.username ?? payer.displayName ?? index}-${index}`}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="truncate text-slate-300">
                        {index + 1}. {payer.displayName || payer.username || 'Người chơi'}
                      </span>
                      <span className="whitespace-nowrap font-semibold text-emerald-300">
                        {formatVnd(payer.revenueVnd ?? payer.totalVnd ?? payer.amountVnd ?? 0)}
                      </span>
                    </div>
                  ))}
                  {!data?.topPayers.length && (
                    <p className="text-xs text-slate-500">Chưa có dữ liệu nạp</p>
                  )}
                </div>
              </MagicCard>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
