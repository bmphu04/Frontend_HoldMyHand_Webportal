import { FormEvent, useCallback, useEffect, useState } from 'react'
import {
  BadgeDollarSign,
  ChevronLeft,
  ChevronRight,
  Coins,
  Filter,
  Package,
  RefreshCw,
  Search,
  Shirt,
  ShoppingBag,
} from 'lucide-react'
import { adminFinanceApi, type AdminTransactionFilters } from '@/api'
import { MagicCard } from '@/components/ui'
import type { AdminStoreStats, AdminTransaction, AdminTransactionsResponse } from '@/types'
import { openDatePicker } from '@/utils/datePicker'

const EMPTY_FILTERS: AdminTransactionFilters = {
  type: 'ALL',
  username: '',
  skin: '',
  package: '',
  from: '',
  to: '',
}

const formatVnd = (value: number) => `${Math.round(value).toLocaleString('vi-VN')} ₫`

const getTransactionType = (item: AdminTransaction) => item.type ?? item.transactionType ?? 'UNKNOWN'
const getTransactionId = (item: AdminTransaction) => item.transactionId ?? item.id ?? '—'

const typeLabel = (type: string) => {
  const normalized = type.toUpperCase()
  if (normalized.includes('TOP') || normalized.includes('DEPOSIT')) return 'Nạp gói'
  if (normalized.includes('SKIN') || normalized.includes('PURCHASE')) return 'Mua skin'
  return type
}

export default function Transactions() {
  const [draft, setDraft] = useState<AdminTransactionFilters>(EMPTY_FILTERS)
  const [filters, setFilters] = useState<AdminTransactionFilters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<AdminTransactionsResponse | null>(null)
  const [storeStats, setStoreStats] = useState<AdminStoreStats>({ skins: [], packages: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const transactions = await adminFinanceApi.getTransactions({
        ...filters,
        type: filters.type === 'ALL' ? undefined : filters.type,
        page,
        pageSize: 20,
      })
      setResult(transactions)
    } catch {
      setError('Không thể tải dữ liệu giao dịch. Vui lòng kiểm tra kết nối API.')
    } finally {
      setLoading(false)
    }
  }, [filters, page])

  const loadStoreStats = useCallback(async () => {
    try {
      setStoreStats(await adminFinanceApi.getStoreStats())
    } catch {
      // Store stats is supplementary; it must not block transaction filtering.
      setStoreStats({ skins: [], packages: [] })
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    void loadStoreStats()
  }, [loadStoreStats])

  const applyFilters = (event: FormEvent) => {
    event.preventDefault()
    if (draft.from && draft.to && draft.from > draft.to) {
      setError('Ngày bắt đầu không được lớn hơn ngày kết thúc.')
      return
    }
    setPage(1)
    setFilters({ ...draft })
  }

  const clearFilters = () => {
    setDraft(EMPTY_FILTERS)
    setFilters(EMPTY_FILTERS)
    setPage(1)
  }

  const summary = result?.summary

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Giao dịch & cửa hàng</h2>
          <p className="mt-1 text-sm text-slate-400">Theo dõi lượt nạp, mua skin và hành vi mua hàng</p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="flex w-fit items-center gap-2 rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Tổng giao dịch', value: (summary?.totalTransactions ?? result?.total ?? 0).toLocaleString('vi-VN'), icon: ShoppingBag, color: 'text-cyan-400' },
          { label: 'Doanh thu', value: formatVnd(summary?.totalRevenueVnd ?? summary?.totalAmountVnd ?? 0), icon: BadgeDollarSign, color: 'text-amber-400' },
          { label: 'Lượt nạp', value: (summary?.totalTopUps ?? 0).toLocaleString('vi-VN'), icon: Coins, color: 'text-emerald-400' },
          { label: 'Lượt mua skin', value: (summary?.totalSkinPurchases ?? 0).toLocaleString('vi-VN'), icon: Shirt, color: 'text-indigo-400' },
        ].map((card) => (
          <MagicCard key={card.label} interactive={false} className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">{card.label}</span>
              <card.icon className={`h-4 w-4 ${card.color}`} />
            </div>
            <p className="mt-2 text-xl font-extrabold text-white">{loading && !result ? '…' : card.value}</p>
          </MagicCard>
        ))}
      </div>

      <MagicCard interactive={false} className="p-4">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
          <Filter className="h-4 w-4 text-amber-400" />
          Bộ lọc giao dịch
        </div>
        <form onSubmit={applyFilters} className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="text-xs text-slate-400">
            Loại giao dịch
            <select
              value={draft.type}
              onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111c] px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-amber-400"
            >
              <option value="ALL">Tất cả</option>
              <option value="TOP_UP">Nạp gói</option>
              <option value="SKIN_PURCHASE">Mua skin</option>
            </select>
          </label>
          <label className="text-xs text-slate-400">
            Username
            <div className="relative mt-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <input
                value={draft.username}
                onChange={(event) => setDraft((current) => ({ ...current, username: event.target.value }))}
                placeholder="Nhập username"
                className="w-full rounded-lg border border-slate-700 bg-[#0c111c] py-2.5 pl-9 pr-3 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-400"
              />
            </div>
          </label>
          <label className="text-xs text-slate-400">
            Skin
            <input
              value={draft.skin}
              onChange={(event) => setDraft((current) => ({ ...current, skin: event.target.value }))}
              placeholder="Tên hoặc mã skin"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111c] px-3 py-2.5 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-400"
            />
          </label>
          <label className="text-xs text-slate-400">
            Gói nạp
            <input
              value={draft.package}
              onChange={(event) => setDraft((current) => ({ ...current, package: event.target.value }))}
              placeholder="Tên hoặc mã gói"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111c] px-3 py-2.5 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-amber-400"
            />
          </label>
          <label className="text-xs text-slate-400">
            Từ ngày
            <input
              type="date"
              onClick={(event) => openDatePicker(event.currentTarget)}
              value={draft.from}
              onChange={(event) => setDraft((current) => ({ ...current, from: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111c] px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-amber-400"
            />
          </label>
          <label className="text-xs text-slate-400">
            Đến ngày
            <input
              type="date"
              onClick={(event) => openDatePicker(event.currentTarget)}
              value={draft.to}
              min={draft.from}
              onChange={(event) => setDraft((current) => ({ ...current, to: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0c111c] px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-amber-400"
            />
          </label>
          <div className="flex items-end gap-2 md:col-span-2">
            <button type="submit" className="flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300">
              <Filter className="h-4 w-4" /> Áp dụng
            </button>
            <button type="button" onClick={clearFilters} className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5">
              Xóa lọc
            </button>
          </div>
        </form>
      </MagicCard>

      {error && <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>}

      <MagicCard interactive={false} className="overflow-hidden p-0">
        <div className="border-b border-slate-800 px-5 py-4">
          <h3 className="text-sm font-bold text-white">Danh sách giao dịch</h3>
          <p className="mt-0.5 text-xs text-slate-500">{result?.total ?? 0} kết quả</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-slate-800 bg-white/[0.02] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Mã giao dịch</th>
                <th className="px-4 py-3">Người chơi</th>
                <th className="px-4 py-3">Loại</th>
                <th className="px-4 py-3">Nội dung</th>
                <th className="px-4 py-3 text-right">VND</th>
                <th className="px-4 py-3 text-right">Coins</th>
                <th className="px-5 py-3">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {loading && !result ? (
                <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-500">Đang tải giao dịch…</td></tr>
              ) : !result?.items.length ? (
                <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-500">Không có giao dịch phù hợp</td></tr>
              ) : result.items.map((item, index) => {
                const type = getTransactionType(item)
                const content = item.skinName ?? item.packageName ?? item.skinId ?? item.packageId ?? '—'
                const time = item.createdAt ?? item.occurredAt
                return (
                  <tr key={`${getTransactionId(item)}-${index}`} className="hover:bg-white/[0.025]">
                    <td className="max-w-40 truncate px-5 py-3 font-mono text-slate-400" title={getTransactionId(item)}>{getTransactionId(item)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {item.account?.avatarUrl ? (
                          <img
                            src={item.account.avatarUrl}
                            alt=""
                            className="h-7 w-7 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400/10 text-[10px] font-bold text-amber-300">
                            {(item.account?.displayName ?? item.account?.username ?? item.displayName ?? item.username ?? '?').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">
                            {item.account?.displayName ?? item.displayName ?? item.account?.username ?? item.username ?? '—'}
                          </p>
                          {item.account?.displayName && item.account.username && (
                            <p className="truncate text-[10px] text-slate-500">@{item.account.username}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2 py-1 text-[10px] font-semibold text-amber-300">{typeLabel(type)}</span></td>
                    <td className="px-4 py-3">{content}</td>
                    <td className="px-4 py-3 text-right font-semibold text-amber-300">{formatVnd(item.amountVnd ?? item.amount ?? 0)}</td>
                    <td className={`px-4 py-3 text-right ${(item.coins ?? item.amount ?? 0) < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                      {(item.coins ?? item.amount ?? 0).toLocaleString('vi-VN')}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{time ? new Date(time).toLocaleString('vi-VN') : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-4 text-xs text-slate-400">
          <span>Trang {result?.page ?? page} / {result?.totalPages ?? 1}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-700 p-2 hover:text-white disabled:opacity-30" aria-label="Trang trước"><ChevronLeft className="h-4 w-4" /></button>
            <button type="button" disabled={page >= (result?.totalPages ?? 1) || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-700 p-2 hover:text-white disabled:opacity-30" aria-label="Trang sau"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      </MagicCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MagicCard glowColor="indigo" interactive={false}>
          <h3 className="flex items-center gap-2 text-sm font-bold text-white"><Shirt className="h-4 w-4 text-indigo-400" /> Skin được mua nhiều</h3>
          <div className="mt-4 space-y-3">
            {storeStats.skins.slice(0, 8).map((item, index) => (
              <div key={item.skinId ?? item.id ?? index} className="flex items-center justify-between border-b border-slate-800/60 pb-2 text-xs">
                <span className="text-slate-300">{index + 1}. {item.skinName ?? item.name ?? item.skinId ?? 'Skin'}</span>
                <span className="font-semibold text-indigo-300">{item.purchaseCount ?? item.count ?? item.quantity ?? 0} lượt</span>
              </div>
            ))}
            {!storeStats.skins.length && <p className="py-6 text-center text-xs text-slate-500">Chưa có dữ liệu mua skin</p>}
          </div>
        </MagicCard>
        <MagicCard glowColor="emerald" interactive={false}>
          <h3 className="flex items-center gap-2 text-sm font-bold text-white"><Package className="h-4 w-4 text-emerald-400" /> Gói nạp được chọn nhiều</h3>
          <div className="mt-4 space-y-3">
            {storeStats.packages.slice(0, 8).map((item, index) => (
              <div key={item.packageId ?? item.id ?? index} className="flex items-center justify-between border-b border-slate-800/60 pb-2 text-xs">
                <span className="text-slate-300">{index + 1}. {item.packageName ?? item.name ?? item.packageId ?? 'Gói nạp'}</span>
                <span className="font-semibold text-emerald-300">{item.purchaseCount ?? item.count ?? item.quantity ?? 0} lượt</span>
              </div>
            ))}
            {!storeStats.packages.length && <p className="py-6 text-center text-xs text-slate-500">Chưa có dữ liệu nạp gói</p>}
          </div>
        </MagicCard>
      </div>
    </div>
  )
}
