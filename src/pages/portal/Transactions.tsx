import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Coins,
  Hourglass,
  Plus,
  ReceiptText,
  RefreshCw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react'
import { walletApi } from '@/api'
import type { WalletOrderHistoryItem } from '@/types'

type OrderFilter = 'ALL' | 'PAID' | 'PENDING' | 'UNSUCCESSFUL'

const FILTERS: { id: OrderFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'PAID', label: 'Thành công' },
  { id: 'PENDING', label: 'Đang chờ' },
  { id: 'UNSUCCESSFUL', label: 'Chưa thành công' },
]

const UNSUCCESSFUL_STATUSES = new Set(['EXPIRED', 'CANCELLED', 'FAILED'])

function formatVnd(amount?: number): string {
  return typeof amount === 'number'
    ? new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)
    : '--'
}

function formatDateTime(value?: string | null): string {
  if (!value) return '--'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '--'
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getStatusMeta(status: string) {
  switch (status.toUpperCase()) {
    case 'PAID':
      return {
        label: 'Thành công',
        icon: CheckCircle2,
        badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
        iconClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
      }
    case 'PENDING':
      return {
        label: 'Đang chờ',
        icon: Hourglass,
        badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
        iconClass: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
      }
    case 'EXPIRED':
      return {
        label: 'Đã hết hạn',
        icon: Clock3,
        badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
        iconClass: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
      }
    case 'CANCELLED':
      return {
        label: 'Đã hủy',
        icon: XCircle,
        badgeClass: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
        iconClass: 'border-slate-500/30 bg-slate-500/10 text-slate-400',
      }
    case 'FAILED':
      return {
        label: 'Thất bại',
        icon: XCircle,
        badgeClass: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
        iconClass: 'border-rose-500/30 bg-rose-500/10 text-rose-400',
      }
    default:
      return {
        label: status || 'Không xác định',
        icon: ReceiptText,
        badgeClass: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
        iconClass: 'border-slate-500/30 bg-slate-500/10 text-slate-400',
      }
  }
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-5 border-b border-white/[0.06] py-3 last:border-0">
      <span className="text-xs text-slate-500">{label}</span>
      <span className={`text-right text-xs font-semibold text-slate-200 ${mono ? 'font-mono' : ''}`}>
        {value}
      </span>
    </div>
  )
}

export default function PortalTransactions() {
  const [orders, setOrders] = useState<WalletOrderHistoryItem[]>([])
  const [filter, setFilter] = useState<OrderFilter>('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<WalletOrderHistoryItem | null>(null)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await walletApi.getOrders()
      setOrders(Array.isArray(response.orders) ? response.orders : [])
    } catch (err: any) {
      const message = err?.response?.data?.message
      setError(typeof message === 'string' ? message : 'Không thể tải lịch sử giao dịch. Vui lòng thử lại.')
      setOrders([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const filteredOrders = useMemo(() => {
    if (filter === 'ALL') return orders
    if (filter === 'UNSUCCESSFUL') {
      return orders.filter((order) => UNSUCCESSFUL_STATUSES.has(order.status.toUpperCase()))
    }
    return orders.filter((order) => order.status.toUpperCase() === filter)
  }, [filter, orders])

  const summary = useMemo(() => {
    const paid = orders.filter((order) => order.status.toUpperCase() === 'PAID')
    return {
      paidCount: paid.length,
      amount: paid.reduce((sum, order) => sum + (order.amountVnd || 0), 0),
      coins: paid.reduce((sum, order) => sum + (order.coins || 0), 0),
    }
  }, [orders])

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-amber-400">
            <Sparkles className="h-3.5 w-3.5" /> PAYMENT ARCHIVE
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">Lịch sử giao dịch</h1>
          <p className="mt-1 text-xs text-slate-400">Theo dõi trạng thái và chi tiết 20 đơn nạp gần nhất của bạn.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-slate-200 transition-all hover:border-amber-400/40 hover:text-amber-300 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
          </button>
          <Link
            to="/transaction"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-[0_0_18px_rgba(245,158,11,0.2)] transition-all hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" /> Nạp xu
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Đơn gần đây', value: orders.length.toLocaleString('vi-VN'), sub: 'Tối đa 20 đơn mới nhất', icon: ReceiptText, cls: 'border-purple-500/30 bg-purple-500/15 text-purple-400' },
          { label: 'Thành công', value: summary.paidCount.toLocaleString('vi-VN'), sub: 'Đơn đã được ghi nhận', icon: CheckCircle2, cls: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400' },
          { label: 'Đã thanh toán', value: formatVnd(summary.amount), sub: 'Trong 20 đơn gần nhất', icon: Banknote, cls: 'border-sky-500/30 bg-sky-500/15 text-sky-400' },
          { label: 'Xu đã nhận', value: summary.coins.toLocaleString('vi-VN'), sub: 'Từ các đơn thành công', icon: Coins, cls: 'border-amber-500/30 bg-amber-500/15 text-amber-400' },
        ].map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className="relative rounded-xl border border-white/10 bg-[#0d101b]/90 p-5 transition-all hover:border-white/20">
              <span className="pointer-events-none absolute bottom-3 right-3 h-2.5 w-2.5 border-b border-r border-amber-400/35" />
              <div className={`mb-3.5 flex h-9 w-9 items-center justify-center rounded-lg border ${card.cls}`}><Icon className="h-4 w-4" /></div>
              <p className="text-xs font-medium text-slate-400">{card.label}</p>
              <p className="mt-1 break-words text-xl font-extrabold text-white sm:text-2xl">{loading ? '—' : card.value}</p>
              <p className="mt-1 text-[11px] text-slate-500">{card.sub}</p>
            </div>
          )
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0d101b]/90">
        <div className="flex flex-col gap-4 border-b border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <ReceiptText className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">Danh sách đơn nạp</h2>
            <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-slate-300">{filteredOrders.length}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${filter === item.id ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.24)]' : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className="space-y-3 p-10 text-center">
            <AlertCircle className="mx-auto h-9 w-9 text-rose-400" />
            <p className="text-sm font-semibold text-rose-300">{error}</p>
            <button type="button" onClick={loadOrders} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/15"><RefreshCw className="h-3.5 w-3.5" /> Thử lại</button>
          </div>
        ) : loading ? (
          <div className="space-y-3 p-5">{[1, 2, 3, 4, 5].map((item) => <div key={item} className="h-[72px] animate-pulse rounded-xl border border-white/5 bg-white/[0.03]" />)}</div>
        ) : filteredOrders.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <ReceiptText className="mx-auto mb-3 h-11 w-11 text-slate-600" />
            <p className="text-sm font-semibold text-slate-300">Không có giao dịch phù hợp</p>
            <p className="mt-1 text-xs text-slate-500">Thử chọn trạng thái khác hoặc tạo đơn nạp mới.</p>
          </div>
        ) : (
          <div>
            <div className="hidden grid-cols-[minmax(240px,1.5fr)_minmax(150px,1fr)_120px_150px_20px] items-center gap-5 border-b border-white/[0.06] bg-white/[0.018] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 md:grid">
              <span>Đơn hàng</span>
              <span>Thanh toán</span>
              <span>Số xu</span>
              <span>Trạng thái</span>
              <span className="sr-only">Xem</span>
            </div>
            <div className="divide-y divide-white/[0.06]">
            {filteredOrders.map((order) => {
              const status = getStatusMeta(order.status)
              const StatusIcon = status.icon
              return (
                <button
                  key={order.orderId || order.orderCode}
                  type="button"
                  onClick={() => setSelectedOrder(order)}
                  className="group w-full px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04] sm:px-5"
                >
                  <div className="flex items-center gap-3 md:hidden">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${status.iconClass}`}>
                      <StatusIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="truncate font-mono text-sm font-bold text-white">{order.orderCode}</p>
                        <p className="shrink-0 text-sm font-extrabold text-white">{formatVnd(order.amountVnd)}</p>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-3">
                        <p className="truncate text-[11px] text-slate-500">{formatDateTime(order.createdAt)}</p>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
                            <Coins className="h-3 w-3" />+{order.coins.toLocaleString('vi-VN')}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${status.badgeClass}`}>
                            {status.label}
                          </span>
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-400" />
                  </div>

                  <div className="hidden grid-cols-[minmax(240px,1.5fr)_minmax(150px,1fr)_120px_150px_20px] items-center gap-5 md:grid">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${status.iconClass}`}>
                        <StatusIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-mono text-sm font-bold text-white transition-colors group-hover:text-amber-200">{order.orderCode}</p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">{formatDateTime(order.createdAt)}</p>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-100">{formatVnd(order.amountVnd)}</p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">{order.packageId}</p>
                    </div>
                    <div className="flex items-center gap-1.5 text-sm font-extrabold text-amber-300">
                      <Coins className="h-3.5 w-3.5" />+{order.coins.toLocaleString('vi-VN')}
                    </div>
                    <div>
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${status.badgeClass}`}>
                        {status.label}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-600 transition-all group-hover:translate-x-0.5 group-hover:text-amber-400" />
                  </div>
                </button>
              )
            })}
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {selectedOrder && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => event.target === event.currentTarget && setSelectedOrder(null)}
          >
            <motion.div initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.98 }} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-white/10 bg-[#10131f] shadow-2xl sm:rounded-2xl">
              <div className="sticky top-0 z-10 flex items-start justify-between border-b border-white/10 bg-[#10131f]/95 p-5 backdrop-blur">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">Chi tiết giao dịch</p>
                  <h3 className="mt-1 font-mono text-lg font-extrabold text-white">{selectedOrder.orderCode}</h3>
                </div>
                <button type="button" onClick={() => setSelectedOrder(null)} aria-label="Đóng" className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
              </div>
              <div className="space-y-5 p-5">
                <OrderStatusPanel order={selectedOrder} />

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
                    <p className="text-[11px] text-slate-500">Số tiền</p>
                    <p className="mt-1 text-base font-extrabold text-white">{formatVnd(selectedOrder.amountVnd)}</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
                    <p className="text-[11px] text-slate-500">Số xu</p>
                    <p className="mt-1 flex items-center gap-1.5 text-base font-extrabold text-amber-300"><Coins className="h-4 w-4" />+{selectedOrder.coins.toLocaleString('vi-VN')}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-4">
                  <DetailRow label="Mã đơn" value={selectedOrder.orderCode} mono />
                  <DetailRow label="Gói nạp" value={selectedOrder.packageId} mono />
                  <DetailRow label="Tạo lúc" value={formatDateTime(selectedOrder.createdAt)} />
                  <DetailRow label="Hết hạn lúc" value={formatDateTime(selectedOrder.expiresAt)} />
                  {selectedOrder.paidAt && <DetailRow label="Thanh toán lúc" value={formatDateTime(selectedOrder.paidAt)} />}
                </div>

                {selectedOrder.bank && (
                  <div>
                    <div className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-300"><Banknote className="h-3.5 w-3.5 text-amber-400" />Tài khoản nhận</div>
                    <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-4">
                      <DetailRow label="Ngân hàng" value={selectedOrder.bank.code} />
                      <DetailRow label="Số tài khoản" value={selectedOrder.bank.accountNumber} mono />
                      <DetailRow label="Chủ tài khoản" value={selectedOrder.bank.accountName} />
                    </div>
                  </div>
                )}

                <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500"><CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />Nếu bạn đã chuyển khoản nhưng trạng thái chưa cập nhật, hãy chờ vài phút rồi nhấn “Làm mới”.</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function OrderStatusPanel({ order }: { order: WalletOrderHistoryItem }) {
  const status = getStatusMeta(order.status)
  const StatusIcon = status.icon
  const normalized = order.status.toUpperCase()
  const description = normalized === 'PAID'
    ? 'Xu đã được cộng vào ví của bạn.'
    : normalized === 'PENDING'
      ? 'Đơn đang chờ hệ thống xác nhận thanh toán.'
      : 'Đơn này không phát sinh cộng xu.'

  return (
    <div className={`flex items-center gap-3 rounded-xl border p-4 ${status.badgeClass}`}>
      <StatusIcon className="h-5 w-5" />
      <div>
        <p className="text-sm font-extrabold">{status.label}</p>
        <p className="mt-0.5 text-[11px] opacity-75">{description}</p>
      </div>
    </div>
  )
}
