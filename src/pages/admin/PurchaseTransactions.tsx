import { FormEvent, useCallback, useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Filter,
  Flame,
  RefreshCw,
  RotateCcw,
  Search,
  Shirt,
  ShoppingBag,
  Users,
} from 'lucide-react'
import { adminFinanceApi, type AdminPurchaseFilters } from '@/api'
import { MagicCard } from '@/components/ui'
import type { AdminPurchasesResponse } from '@/types'

const PAGE_LIMIT = 50

const EMPTY_FILTERS: AdminPurchaseFilters = {
  username: '',
  accountId: '',
  skinId: '',
  role: '',
  from: '',
  to: '',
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

export default function PurchaseTransactions() {
  const [draft, setDraft] = useState<AdminPurchaseFilters>(EMPTY_FILTERS)
  const [filters, setFilters] = useState<AdminPurchaseFilters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<AdminPurchasesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminFinanceApi.getPurchaseTransactions({
        ...filters,
        page,
        limit: PAGE_LIMIT,
      })
      setResult(res)
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || 'Không thể tải lịch sử mua vật phẩm.'
      setError(typeof msg === 'string' ? msg : 'Không thể tải lịch sử mua vật phẩm.')
    } finally {
      setLoading(false)
    }
  }, [filters, page])

  useEffect(() => {
    void loadData()
  }, [loadData])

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
  const items = result?.items ?? []
  const bySkin = summary?.bySkin ?? []
  const totalPages = Math.max(1, result?.totalPages ?? 1)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Lịch sử mua vật phẩm
          </h2>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Theo dõi lượt mua skin trong game và thống kê skin bán chạy theo vai Bố / Con
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#141a26] border border-slate-800 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-[#1a2232] transition-colors disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MagicCard glowColor="indigo" interactive={false} className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tổng lượt mua</span>
            <ShoppingBag className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {(summary?.purchaseCount ?? 0).toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">Giao dịch mua vật phẩm khớp bộ lọc</p>
        </MagicCard>

        <MagicCard glowColor="amber" interactive={false} className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tổng Coins đã tiêu</span>
            <Coins className="w-4 h-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-300">
            {(summary?.coinsSpent ?? 0).toLocaleString('vi-VN')} Coins
          </p>
          <p className="mt-1 text-xs text-slate-500">Tổng giá trị vật phẩm đã bán</p>
        </MagicCard>

        <MagicCard glowColor="emerald" interactive={false} className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Người mua duy nhất</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {(summary?.uniqueBuyers ?? 0).toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">Tài khoản đã mua ít nhất 1 skin</p>
        </MagicCard>
      </div>

      {/* Best-selling Skins Table (summary.bySkin) */}
      <MagicCard glowColor="amber" interactive={false} className="overflow-hidden !p-0">
        <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-900/40 flex items-center justify-between">
          <h3 className="font-bold text-white text-sm flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            Skin bán chạy ({bySkin.length})
          </h3>
          <span className="text-[11px] text-slate-400">Xếp theo số lượt mua giảm dần</span>
        </div>

        {bySkin.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-slate-500">
            Chưa có dữ liệu mua skin trong khoảng lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[11px] uppercase bg-slate-900/30">
                  <th className="px-6 py-3 w-16">#</th>
                  <th className="px-6 py-3">Skin</th>
                  <th className="px-6 py-3">Loại (Role)</th>
                  <th className="px-6 py-3 text-right">Lượt mua</th>
                  <th className="px-6 py-3 text-right">Coins đã tiêu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-slate-300">
                {bySkin.map((skin, idx) => (
                  <tr
                    key={skin.skinId}
                    onClick={() => {
                      const next = { ...draft, skinId: skin.skinId }
                      setDraft(next)
                      setFilters(next)
                      setPage(1)
                    }}
                    title="Bấm để lọc lịch sử theo skin này"
                    className="hover:bg-slate-800/30 cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-3 font-mono font-bold text-amber-400">
                      #{idx + 1}
                    </td>
                    <td className="px-6 py-3">
                      <p className="font-semibold text-white">
                        {skin.skinName || skin.skinId}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500">{skin.skinId}</p>
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          skin.role === 'Dad'
                            ? 'bg-sky-500/10 text-sky-300 border-sky-500/25'
                            : 'bg-pink-500/10 text-pink-300 border-pink-500/25'
                        }`}
                      >
                        {skin.role || '—'}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right font-mono font-bold text-white">
                      {skin.count.toLocaleString('vi-VN')} lượt
                    </td>
                    <td className="px-6 py-3 text-right font-mono font-bold text-amber-300">
                      {skin.coinsSpent.toLocaleString('vi-VN')} Coins
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </MagicCard>

      {/* Filter Form */}
      <MagicCard interactive={false} className="p-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <Filter className="w-3.5 h-3.5 text-amber-400" />
            Bộ lọc lịch sử mua vật phẩm
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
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
              value={draft.skinId ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, skinId: e.target.value }))}
              placeholder="Skin ID (vd: dad_skin_...)"
              className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />

            <select
              value={draft.role ?? ''}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  role: e.target.value as AdminPurchaseFilters['role'],
                }))
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-400/60"
            >
              <option value="">Tất cả loại skin</option>
              <option value="Dad">Dad</option>
              <option value="Child">Child</option>
            </select>

            <input
              type="date"
              value={draft.from ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
              aria-label="Từ ngày"
              className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-400/60"
            />

            <input
              type="date"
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

      {/* Purchases Table */}
      <MagicCard glowColor="indigo" interactive={false} className="overflow-hidden !p-0">
        <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-900/40 flex items-center justify-between">
          <h3 className="font-bold text-white text-sm flex items-center gap-2">
            <Shirt className="w-4 h-4 text-indigo-400" />
            Danh sách giao dịch mua ({result?.total ?? 0})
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
                <th className="px-5 py-3">Người chơi</th>
                <th className="px-5 py-3">Vật phẩm / Skin</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3 text-right">Giá (Coins)</th>
                <th className="px-5 py-3 text-right">Số dư sau</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 text-slate-300">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-500">
                    Đang tải lịch sử mua vật phẩm...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-14 text-center text-slate-500">
                    Không có giao dịch mua vật phẩm nào phù hợp.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.transactionId} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-400">
                      <span title={item.transactionId}>
                        {item.transactionId.length > 12
                          ? `${item.transactionId.slice(0, 10)}...`
                          : item.transactionId}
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
                      <p className="font-semibold text-slate-100">
                        {item.skinName || item.skinId}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500">{item.skinId}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          item.skinRole === 'Dad'
                            ? 'bg-sky-500/10 text-sky-300 border-sky-500/25'
                            : 'bg-pink-500/10 text-pink-300 border-pink-500/25'
                        }`}
                      >
                        {item.skinRole || '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-extrabold text-amber-300">
                      {item.price.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-slate-300">
                      {item.balanceAfter != null
                        ? item.balanceAfter.toLocaleString('vi-VN')
                        : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-500/10 text-emerald-400 border-emerald-500/25">
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {formatDateTime(item.createdAt)}
                    </td>
                  </tr>
                ))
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
