import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, BadgeDollarSign, RefreshCw, Users } from 'lucide-react'
import { adminFinanceApi } from '@/api'
import { MagicCard } from '@/components/ui'
import type { AdminRevenueStats, RevenueGroupBy } from '@/types'

const formatVnd = (value: number) => `${Math.round(value).toLocaleString('vi-VN')} ₫`

const pointValue = (point: AdminRevenueStats['chart'][number]) =>
  Number(point.revenueVnd ?? point.revenue ?? point.amountVnd ?? 0)

const pointLabel = (point: AdminRevenueStats['chart'][number]) =>
  point.label ?? point.period ?? point.date ?? '—'

export default function RevenueOverview() {
  const [groupBy, setGroupBy] = useState<RevenueGroupBy>('day')
  const [data, setData] = useState<AdminRevenueStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadRevenue = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await adminFinanceApi.getRevenue(groupBy))
    } catch {
      setError('Không thể tải thống kê doanh thu.')
    } finally {
      setLoading(false)
    }
  }, [groupBy])

  useEffect(() => {
    void loadRevenue()
  }, [loadRevenue])

  const maxRevenue = useMemo(
    () => Math.max(1, ...(data?.chart.map(pointValue) ?? [0])),
    [data]
  )

  const change = data?.changePercent ?? 0
  const ChangeIcon = change >= 0 ? ArrowUpRight : ArrowDownRight

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-white">Doanh thu & cửa hàng</h3>
          <p className="mt-0.5 text-xs text-slate-400">Dữ liệu thanh toán thực tế từ hệ thống</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={groupBy}
            onChange={(event) => setGroupBy(event.target.value as RevenueGroupBy)}
            className="rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs text-slate-200 outline-none focus:border-amber-400"
          >
            <option value="day">Theo ngày</option>
            <option value="week">Theo tuần</option>
            <option value="month">Theo tháng</option>
          </select>
          <button
            type="button"
            onClick={() => void loadRevenue()}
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
              <p className={`mt-1 flex items-center gap-1 text-xs ${change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                <ChangeIcon className="h-3.5 w-3.5" />
                {Math.abs(change).toLocaleString('vi-VN')}% so với kỳ trước
              </p>
            </MagicCard>
            <MagicCard glowColor="cyan" interactive={false} className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>ARPPU</span>
                <Users className="h-4 w-4 text-cyan-400" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-white">{formatVnd(data?.arppu ?? 0)}</p>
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
            <MagicCard interactive={false} className="p-4">
              <h4 className="text-sm font-semibold text-white">Biểu đồ doanh thu</h4>
              {data?.chart.length ? (
                <div className="mt-5 flex h-52 items-end gap-2 overflow-x-auto border-b border-slate-700/60">
                  {data.chart.map((point, index) => {
                    const value = pointValue(point)
                    return (
                      <div key={`${pointLabel(point)}-${index}`} className="group flex h-full min-w-12 flex-1 flex-col justify-end">
                        <div className="relative flex min-h-0 flex-1 items-end justify-center">
                          <div
                            className="w-full max-w-12 rounded-t-md bg-gradient-to-t from-amber-600 to-amber-300 transition-opacity group-hover:opacity-80"
                            style={{ height: `${Math.max(3, (value / maxRevenue) * 100)}%` }}
                            title={`${pointLabel(point)}: ${formatVnd(value)}`}
                          />
                        </div>
                        <span className="block h-6 max-w-14 truncate pt-1 text-[10px] text-slate-500">
                          {pointLabel(point)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="flex h-52 items-center justify-center text-sm text-slate-500">Chưa có dữ liệu trong kỳ</div>
              )}
            </MagicCard>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <MagicCard glowColor="indigo" interactive={false} className="p-4">
                <h4 className="text-sm font-semibold text-white">Top skin</h4>
                <div className="mt-3 space-y-2">
                  {(data?.topSkins ?? []).slice(0, 4).map((item, index) => (
                    <div key={item.skinId ?? item.id ?? index} className="flex items-center justify-between text-xs">
                      <span className="truncate text-slate-300">{index + 1}. {item.skinName ?? item.name ?? item.skinId ?? 'Skin'}</span>
                      <span className="font-semibold text-indigo-300">{item.purchaseCount ?? item.count ?? item.quantity ?? 0} lượt</span>
                    </div>
                  ))}
                  {!data?.topSkins.length && <p className="text-xs text-slate-500">Chưa có lượt mua skin</p>}
                </div>
              </MagicCard>
              <MagicCard glowColor="emerald" interactive={false} className="p-4">
                <h4 className="text-sm font-semibold text-white">Top người nạp</h4>
                <div className="mt-3 space-y-2">
                  {(data?.topPayers ?? []).slice(0, 4).map((payer, index) => (
                    <div key={`${payer.username}-${index}`} className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate text-slate-300">{index + 1}. {payer.username ?? 'Người chơi'}</span>
                      <span className="whitespace-nowrap font-semibold text-emerald-300">
                        {formatVnd(payer.totalVnd ?? payer.revenueVnd ?? payer.amountVnd ?? 0)}
                      </span>
                    </div>
                  ))}
                  {!data?.topPayers.length && <p className="text-xs text-slate-500">Chưa có dữ liệu nạp</p>}
                </div>
              </MagicCard>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
