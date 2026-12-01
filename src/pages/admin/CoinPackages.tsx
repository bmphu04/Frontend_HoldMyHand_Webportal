import { useCallback, useEffect, useMemo, useState } from 'react'
import { coinPackagesApi } from '@/api'
import { MagicCard } from '@/components/ui'
import { notify } from '@/lib/toast'
import {
  Coins,
  Plus,
  RefreshCw,
  Search,
  Pencil,
  EyeOff,
  Eye,
  CheckCircle2,
  XCircle,
  X,
  AlertTriangle,
  ArrowRight,
  Loader2,
  ShieldCheck,
} from 'lucide-react'
import type { UpdateCoinPackageRequest, WalletPackage } from '@/types'

type StatusFilter = 'ALL' | 'ACTIVE' | 'HIDDEN'

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('en-US')} VND`
}

export default function CoinPackages() {
  const [packages, setPackages] = useState<WalletPackage[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false)
  const [createForm, setCreateForm] = useState({
    packageId: '',
    name: '',
    amountVnd: '',
    coins: '',
    sortOrder: '1',
  })
  const [creating, setCreating] = useState<boolean>(false)

  // Edit modal
  const [editingPkg, setEditingPkg] = useState<WalletPackage | null>(null)
  const [editForm, setEditForm] = useState({
    name: '',
    amountVnd: '',
    coins: '',
    sortOrder: '',
    isActive: true,
  })
  const [savingEdit, setSavingEdit] = useState<boolean>(false)

  // Hide (DELETE) confirmation modal
  const [hidingPkg, setHidingPkg] = useState<WalletPackage | null>(null)
  const [hidingLoading, setHidingLoading] = useState<boolean>(false)

  // Quick toggle loading state
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const loadPackages = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await coinPackagesApi.getAll()
      setPackages(list)
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || 'Không thể tải danh sách gói nạp.'
      setError(typeof msg === 'string' ? msg : 'Không thể tải danh sách gói nạp.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPackages()
  }, [loadPackages])

  const stats = useMemo(() => {
    const active = packages.filter((p) => p.isActive).length
    const hidden = packages.length - active
    const maxPkg = packages.reduce<WalletPackage | null>(
      (best, cur) => (!best || cur.coins > best.coins ? cur : best),
      null
    )
    return {
      total: packages.length,
      active,
      hidden,
      maxCoins: maxPkg ? maxPkg.coins : 0,
      maxName: maxPkg ? maxPkg.name : '—',
    }
  }, [packages])

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase()
    return packages.filter((pkg) => {
      if (statusFilter === 'ACTIVE' && !pkg.isActive) return false
      if (statusFilter === 'HIDDEN' && pkg.isActive) return false
      if (
        q &&
        !pkg.packageId.toLowerCase().includes(q) &&
        !pkg.name.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [packages, search, statusFilter])

  // Open Create Modal with auto-suggested sortOrder
  const handleOpenCreate = () => {
    const maxSort = packages.reduce((m, p) => Math.max(m, p.sortOrder || 0), 0)
    setCreateForm({
      packageId: '',
      name: '',
      amountVnd: '',
      coins: '',
      sortOrder: String(maxSort + 1),
    })
    setShowCreateModal(true)
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const packageId = createForm.packageId.trim()
    const name = createForm.name.trim()
    const amountVnd = Number(createForm.amountVnd)
    const coins = Number(createForm.coins)
    const sortOrder = Number(createForm.sortOrder)

    if (!packageId) {
      notify.error('Vui lòng nhập mã gói (packageId)')
      return
    }
    if (!name) {
      notify.error('Vui lòng nhập tên gói')
      return
    }
    if (!Number.isFinite(amountVnd) || amountVnd <= 0) {
      notify.error('Giá bán (VND) phải lớn hơn 0')
      return
    }
    if (!Number.isFinite(coins) || coins <= 0) {
      notify.error('Số Coins phải lớn hơn 0')
      return
    }
    if (!Number.isFinite(sortOrder)) {
      notify.error('Thứ tự hiển thị không hợp lệ')
      return
    }

    setCreating(true)
    try {
      await coinPackagesApi.create({
        packageId,
        name,
        amountVnd,
        coins,
        sortOrder,
      })
      notify.success(`Đã tạo gói "${name}" (${packageId})`, 'Tạo gói thành công')
      setShowCreateModal(false)
      await loadPackages()
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Không thể tạo gói nạp mới.'
      notify.error(typeof msg === 'string' ? msg : 'Không thể tạo gói nạp mới.', 'Lỗi')
    } finally {
      setCreating(false)
    }
  }

  // Open Edit Modal
  const handleOpenEdit = (pkg: WalletPackage) => {
    setEditingPkg(pkg)
    setEditForm({
      name: pkg.name,
      amountVnd: String(pkg.amountVnd),
      coins: String(pkg.coins),
      sortOrder: String(pkg.sortOrder),
      isActive: pkg.isActive,
    })
  }

  // Compute exact changed-only payload for PUT /api/admin/coin-packages/{packageId}
  const editChanges = useMemo<{
    payload: UpdateCoinPackageRequest
    diffLines: { label: string; oldVal: string; newVal: string }[]
  }>(() => {
    if (!editingPkg) return { payload: {}, diffLines: [] }
    const payload: UpdateCoinPackageRequest = {}
    const diffLines: { label: string; oldVal: string; newVal: string }[] = []

    const trimmedName = editForm.name.trim()
    if (trimmedName && trimmedName !== editingPkg.name) {
      payload.name = trimmedName
      diffLines.push({ label: 'Tên gói', oldVal: editingPkg.name, newVal: trimmedName })
    }

    const numAmount = Number(editForm.amountVnd)
    if (Number.isFinite(numAmount) && numAmount > 0 && numAmount !== editingPkg.amountVnd) {
      payload.amountVnd = numAmount
      diffLines.push({
        label: 'Giá bán',
        oldVal: formatVnd(editingPkg.amountVnd),
        newVal: formatVnd(numAmount),
      })
    }

    const numCoins = Number(editForm.coins)
    if (Number.isFinite(numCoins) && numCoins > 0 && numCoins !== editingPkg.coins) {
      payload.coins = numCoins
      diffLines.push({
        label: 'Số Coins',
        oldVal: editingPkg.coins.toLocaleString('en-US'),
        newVal: numCoins.toLocaleString('en-US'),
      })
    }

    const numSort = Number(editForm.sortOrder)
    if (Number.isFinite(numSort) && numSort !== editingPkg.sortOrder) {
      payload.sortOrder = numSort
      diffLines.push({
        label: 'Thứ tự',
        oldVal: String(editingPkg.sortOrder),
        newVal: String(numSort),
      })
    }

    if (editForm.isActive !== editingPkg.isActive) {
      payload.isActive = editForm.isActive
      diffLines.push({
        label: 'Trạng thái',
        oldVal: editingPkg.isActive ? 'Đang bán' : 'Đã ẩn',
        newVal: editForm.isActive ? 'Đang bán' : 'Đã ẩn',
      })
    }

    return { payload, diffLines }
  }, [editingPkg, editForm])

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingPkg) return

    const numAmount = Number(editForm.amountVnd)
    const numCoins = Number(editForm.coins)
    if (!editForm.name.trim()) {
      notify.error('Tên gói không được để trống')
      return
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      notify.error('Giá bán (VND) phải lớn hơn 0')
      return
    }
    if (!Number.isFinite(numCoins) || numCoins <= 0) {
      notify.error('Số Coins phải lớn hơn 0')
      return
    }

    if (Object.keys(editChanges.payload).length === 0) {
      notify.info('Chưa có trường nào thay đổi.')
      return
    }

    setSavingEdit(true)
    try {
      await coinPackagesApi.update(editingPkg.packageId, editChanges.payload)
      notify.success(
        `Đã cập nhật gói ${editingPkg.packageId} (đã ghi audit log)`,
        'Cập nhật thành công'
      )
      setEditingPkg(null)
      await loadPackages()
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Không thể cập nhật gói nạp.'
      notify.error(typeof msg === 'string' ? msg : 'Không thể cập nhật gói nạp.', 'Lỗi')
    } finally {
      setSavingEdit(false)
    }
  }

  // Quick re-enable hidden package via PUT { isActive: true }
  const handleRestorePackage = async (pkg: WalletPackage) => {
    setTogglingId(pkg.packageId)
    try {
      await coinPackagesApi.update(pkg.packageId, { isActive: true })
      notify.success(`Đã mở bán lại gói "${pkg.name}"`, 'Đã bật gói')
      await loadPackages()
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Không thể bật lại gói nạp.'
      notify.error(typeof msg === 'string' ? msg : 'Không thể bật lại gói nạp.', 'Lỗi')
    } finally {
      setTogglingId(null)
    }
  }

  // Hide package via DELETE /api/admin/coin-packages/{packageId}
  const handleConfirmHide = async () => {
    if (!hidingPkg) return
    setHidingLoading(true)
    try {
      await coinPackagesApi.hide(hidingPkg.packageId)
      notify.success(`Đã ẩn gói "${hidingPkg.name}" (ngừng bán)`, 'Đã ẩn gói')
      setHidingPkg(null)
      await loadPackages()
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Không thể ẩn gói nạp.'
      notify.error(typeof msg === 'string' ? msg : 'Không thể ẩn gói nạp.', 'Lỗi')
    } finally {
      setHidingLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Quản lý gói nạp</h2>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Quản lý giá bán, số Coins và trạng thái mở bán. Mọi thay đổi đều tự động ghi Audit Log.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadPackages}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#141a26] border border-slate-800 rounded-lg text-xs font-medium text-slate-200 hover:text-white hover:bg-[#1a2232] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Tạo gói mới
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadPackages}
            className="font-bold underline hover:text-rose-200 shrink-0"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MagicCard glowColor="cyan" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Tổng số gói</p>
              <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="emerald" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Đang mở bán</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.active}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="rose" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Đã ẩn (Ngừng bán)</p>
              <p className="text-2xl font-bold text-rose-400 mt-1">{stats.hidden}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center">
              <EyeOff className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>

        <MagicCard glowColor="amber" intensity={3} className="p-4">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400">Gói Coins lớn nhất</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">
                {stats.maxCoins.toLocaleString('en-US')}
              </p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4" />
            </div>
          </div>
        </MagicCard>
      </div>

      {/* Packages Table Card */}
      <MagicCard glowColor="indigo" intensity={3} interactive={false} className="overflow-hidden !p-0">
        <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo mã gói hoặc tên..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `Tất cả (${stats.total})` },
                { id: 'ACTIVE', label: `Đang bán (${stats.active})` },
                { id: 'HIDDEN', label: `Đã ẩn (${stats.hidden})` },
              ] as { id: StatusFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                    : 'bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold tracking-wider text-[11px] uppercase bg-slate-900/40">
                <th className="px-6 py-3 w-20">Thứ tự</th>
                <th className="px-6 py-3">Mã gói</th>
                <th className="px-6 py-3">Tên gói</th>
                <th className="px-6 py-3 text-right">Giá bán</th>
                <th className="px-6 py-3 text-right">Số Coins</th>
                <th className="px-6 py-3">Trạng thái</th>
                <th className="px-6 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 text-slate-300">
              {loading && packages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    Đang tải danh sách gói nạp...
                  </td>
                </tr>
              ) : filteredPackages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center">
                    <Coins className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-300 font-medium">Không tìm thấy gói nạp nào</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Bấm &quot;Tạo gói mới&quot; để thêm gói nạp vào cửa hàng
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPackages.map((pkg) => {
                  const isToggling = togglingId === pkg.packageId
                  const vndPerCoin = pkg.coins > 0 ? Math.round(pkg.amountVnd / pkg.coins) : 0
                  return (
                    <tr
                      key={pkg.packageId}
                      className={`transition-colors ${
                        pkg.isActive
                          ? 'hover:bg-slate-800/30'
                          : 'bg-slate-900/40 opacity-75 hover:opacity-100 hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="px-6 py-3.5">
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-white/[0.04] border border-white/10 font-mono font-bold text-slate-300">
                          {pkg.sortOrder}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="font-mono font-bold text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded border border-amber-400/20">
                          {pkg.packageId}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-white">{pkg.name}</td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-100">
                        {formatVnd(pkg.amountVnd)}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="font-mono font-extrabold text-amber-300">
                          {pkg.coins.toLocaleString('en-US')} Coins
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          ~{vndPerCoin}đ / coin
                        </div>
                      </td>
                      <td className="px-6 py-3.5">
                        {pkg.isActive ? (
                          <span className="inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-semibold border bg-emerald-500/10 text-emerald-400 border-emerald-500/25">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            Đang bán
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full font-semibold border bg-rose-500/10 text-rose-300 border-rose-500/25">
                            <XCircle className="w-3 h-3" />
                            Đã ẩn
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(pkg)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200 hover:border-amber-400/50 hover:text-amber-300 text-[11px] font-bold transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            Sửa
                          </button>

                          {pkg.isActive ? (
                            <button
                              type="button"
                              onClick={() => setHidingPkg(pkg)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 hover:bg-rose-500/20 text-[11px] font-bold transition-colors"
                            >
                              <EyeOff className="w-3 h-3" />
                              Ẩn gói
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => handleRestorePackage(pkg)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20 text-[11px] font-bold transition-colors disabled:opacity-50"
                            >
                              {isToggling ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Eye className="w-3 h-3" />
                              )}
                              Mở bán lại
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </MagicCard>

      {/* ─── CREATE PACKAGE MODAL (POST /api/admin/coin-packages) ─── */}
      {showCreateModal && (
        <div
          onClick={() => !creating && setShowCreateModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0f1320] rounded-2xl border border-white/10 shadow-2xl overflow-hidden text-slate-100"
          >
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Tạo gói nạp mới</h3>
              <button
                type="button"
                disabled={creating}
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Mã gói (packageId) *
                </label>
                <input
                  type="text"
                  required
                  value={createForm.packageId}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, packageId: e.target.value }))
                  }
                  placeholder="vd: vnd_100000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-amber-400/70"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Tên hiển thị *
                </label>
                <input
                  type="text"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="vd: Gói 100.000đ"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-amber-400/70"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Giá bán (VND) *
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    required
                    value={createForm.amountVnd}
                    onChange={(e) =>
                      setCreateForm((f) => ({ ...f, amountVnd: e.target.value }))
                    }
                    placeholder="100000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-amber-400/70"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Số Coins *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={createForm.coins}
                    onChange={(e) =>
                      setCreateForm((f) => ({ ...f, coins: e.target.value }))
                    }
                    placeholder="1200"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-amber-400/70"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Thứ tự hiển thị (sortOrder)
                </label>
                <input
                  type="number"
                  required
                  value={createForm.sortOrder}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, sortOrder: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-amber-400/70"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/15 text-slate-200 text-xs font-bold hover:bg-white/10 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {creating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Đang tạo...
                    </>
                  ) : (
                    'Tạo gói nạp'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── EDIT PACKAGE MODAL (PUT /api/admin/coin-packages/{packageId} — changed fields only) ─── */}
      {editingPkg && (
        <div
          onClick={() => !savingEdit && setEditingPkg(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0f1320] rounded-2xl border border-white/10 shadow-2xl overflow-hidden text-slate-100"
          >
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-white">Chỉnh sửa gói nạp</h3>
                <p className="text-[11px] font-mono text-amber-400 mt-0.5">
                  {editingPkg.packageId}
                </p>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingPkg(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Tên hiển thị
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-amber-400/70"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Giá bán (VND)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    required
                    value={editForm.amountVnd}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, amountVnd: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-amber-400/70"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Số Coins
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editForm.coins}
                    onChange={(e) => setEditForm((f) => ({ ...f, coins: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-amber-400/70"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Thứ tự hiển thị
                  </label>
                  <input
                    type="number"
                    required
                    value={editForm.sortOrder}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, sortOrder: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white font-mono focus:outline-none focus:border-amber-400/70"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Trạng thái bán
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((f) => ({ ...f, isActive: !f.isActive }))
                    }
                    className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                      editForm.isActive
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                    }`}
                  >
                    {editForm.isActive ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Đang bán
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Đang ẩn
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Audit Log Diff Preview */}
              {editChanges.diffLines.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-400/10 border border-amber-400/25 space-y-1.5">
                  <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300">
                    Thay đổi sẽ gửi &amp; ghi Audit Log:
                  </p>
                  {editChanges.diffLines.map((d) => (
                    <div
                      key={d.label}
                      className="flex items-center justify-between text-xs gap-2"
                    >
                      <span className="text-slate-300">{d.label}</span>
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <span className="text-slate-400 line-through">{d.oldVal}</span>
                        <ArrowRight className="w-3 h-3 text-amber-400" />
                        <span className="text-amber-300 font-bold">{d.newVal}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingPkg(null)}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/15 text-slate-200 text-xs font-bold hover:bg-white/10 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || editChanges.diffLines.length === 0}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold transition-all disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Đang lưu...
                    </>
                  ) : (
                    'Lưu thay đổi'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── HIDE CONFIRMATION MODAL (DELETE /api/admin/coin-packages/{packageId}) ─── */}
      {hidingPkg && (
        <div
          onClick={() => !hidingLoading && setHidingPkg(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#0f1320] rounded-2xl border border-white/10 shadow-2xl overflow-hidden text-slate-100 p-6 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                <EyeOff className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">Ẩn gói nạp này?</h3>
                <p className="text-xs font-mono text-amber-400">{hidingPkg.packageId}</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Gói <strong className="text-white">{hidingPkg.name}</strong> ({formatVnd(hidingPkg.amountVnd)} ·{' '}
              {hidingPkg.coins.toLocaleString('en-US')} Coins) sẽ bị ẩn khỏi trang nạp của người chơi và ngừng bán. Bạn có thể mở bán lại bất kỳ lúc nào.
            </p>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={hidingLoading}
                onClick={() => setHidingPkg(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/15 text-slate-200 text-xs font-bold hover:bg-white/10 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={hidingLoading}
                onClick={handleConfirmHide}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {hidingLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Đang ẩn...
                  </>
                ) : (
                  'Xác nhận ẩn'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
