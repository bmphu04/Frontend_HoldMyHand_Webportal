import { FormEvent, useCallback, useEffect, useState } from 'react'
import {
  BadgeDollarSign,
  ChevronLeft,
  ChevronRight,
  Coins,
  Filter,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Users,
  Wallet,
} from 'lucide-react'
import { adminFinanceApi, type AdminWalletTransactionFilters } from '@/api'
import { MagicCard } from '@/components/ui'
import type { AdminWalletTransactionsResponse } from '@/types'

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
  const totalPages = Math.max(1, result?.totalPages ?? 1)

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
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#141a26] border border-slate-800 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-[#1a2232] transition-colors disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

        <MagicCard glowColor="indigo" interactive={false} className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Điều chỉnh Admin</span>
            <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {(summary?.coinsAdjusted ?? 0) > 0 ? '+' : ''}
            {(summary?.coinsAdjusted ?? 0).toLocaleString('vi-VN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {(summary?.adjustmentCount ?? 0).toLocaleString('vi-VN')} lượt điều chỉnh
          </p>
        </MagicCard>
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
