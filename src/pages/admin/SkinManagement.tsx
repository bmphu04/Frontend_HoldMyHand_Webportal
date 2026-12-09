import axios from 'axios'
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import {
  Eye, EyeOff, Loader2, Package, Pencil, Plus, RefreshCw, Search, Shirt,
  ShieldAlert, Trash2, Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  storeSkinsApi,
  type CreateStoreSkinRequest,
  type SkinRole,
  type StoreSkin,
  type UpdateStoreSkinRequest,
} from '@/api'
import { MagicCard, Modal } from '@/components/ui'
import { notify } from '@/lib/toast'

type StatusFilter = 'all' | 'active' | 'hidden'
type RoleFilter = 'all' | SkinRole
type DeleteMode = 'hide' | 'permanent'

const inputClass = 'w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-amber-400/60 disabled:cursor-not-allowed disabled:opacity-50'
const emptyCreateForm = {
  skinId: '', name: '', role: 'Dad' as SkinRole, price: '', stock: '', isActive: true,
}

function apiError(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback
  const message = typeof error.response?.data?.message === 'string' ? error.response.data.message : undefined
  switch (error.response?.status) {
    case 400: return message ?? 'Dữ liệu trang phục không hợp lệ.'
    case 401: return 'Phiên đăng nhập đã hết hạn.'
    case 403: return 'Chỉ tài khoản Admin được quản lý trang phục.'
    case 404: return message ?? 'Không tìm thấy trang phục.'
    case 409: return message ?? 'Không thể thực hiện do dữ liệu đang được sử dụng hoặc skinId đã tồn tại.'
    default: return message ?? fallback
  }
}

function priceLabel(price: number): string {
  return `${price.toLocaleString('vi-VN')} Coins`
}

function roleClass(role: SkinRole): string {
  return role === 'Dad'
    ? 'border-sky-400/25 bg-sky-500/10 text-sky-300'
    : 'border-fuchsia-400/25 bg-fuchsia-500/10 text-fuchsia-300'
}

export default function SkinManagement() {
  const [skins, setSkins] = useState<StoreSkin[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState(emptyCreateForm)
  const [creating, setCreating] = useState(false)

  const [detail, setDetail] = useState<StoreSkin | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)

  const [editing, setEditing] = useState<StoreSkin | null>(null)
  const [editForm, setEditForm] = useState({ name: '', price: '', stock: '', isActive: true })
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<StoreSkin | null>(null)
  const [deleteMode, setDeleteMode] = useState<DeleteMode>('hide')
  const [deleting, setDeleting] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const loadSkins = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setSkins(await storeSkinsApi.getAll())
    } catch (requestError) {
      setError(apiError(requestError, 'Không thể tải danh sách trang phục.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadSkins() }, [loadSkins])

  const stats = useMemo(() => ({
    total: skins.length,
    active: skins.filter((skin) => skin.isActive).length,
    hidden: skins.filter((skin) => !skin.isActive).length,
    dad: skins.filter((skin) => skin.role === 'Dad').length,
    child: skins.filter((skin) => skin.role === 'Child').length,
  }), [skins])

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi')
    return skins.filter((skin) => {
      if (statusFilter === 'active' && !skin.isActive) return false
      if (statusFilter === 'hidden' && skin.isActive) return false
      if (roleFilter !== 'all' && skin.role !== roleFilter) return false
      return !query || skin.skinId.toLocaleLowerCase('vi').includes(query) || skin.name.toLocaleLowerCase('vi').includes(query)
    })
  }, [roleFilter, search, skins, statusFilter])

  const openDetail = async (skinId: string) => {
    setDetailOpen(true)
    setDetail(null)
    setDetailLoading(true)
    try {
      setDetail(await storeSkinsApi.getById(skinId))
    } catch (requestError) {
      notify.error(apiError(requestError, 'Không thể tải chi tiết trang phục.'))
      setDetailOpen(false)
    } finally {
      setDetailLoading(false)
    }
  }

  const openEdit = async (skinId: string) => {
    setDetailLoading(true)
    try {
      const skin = await storeSkinsApi.getById(skinId)
      setEditing(skin)
      setEditForm({
        name: skin.name,
        price: String(skin.price),
        stock: skin.stock == null ? '' : String(skin.stock),
        isActive: skin.isActive,
      })
    } catch (requestError) {
      notify.error(apiError(requestError, 'Không thể tải trang phục để chỉnh sửa.'))
    } finally {
      setDetailLoading(false)
    }
  }

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault()
    const price = Number(createForm.price)
    const stock = createForm.stock === '' ? undefined : Number(createForm.stock)
    if (!createForm.skinId.trim() || !createForm.name.trim()) return notify.error('Vui lòng nhập skinId và tên trang phục.')
    if (!Number.isInteger(price) || price < 0) return notify.error('Giá phải là số nguyên không âm.')
    if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) return notify.error('Tồn kho phải là số nguyên không âm.')

    const payload: CreateStoreSkinRequest = {
      skinId: createForm.skinId.trim(),
      name: createForm.name.trim(),
      role: createForm.role,
      price,
      isActive: createForm.isActive,
      ...(stock === undefined ? {} : { stock }),
    }
    setCreating(true)
    try {
      await storeSkinsApi.create(payload)
      notify.success(`Đã tạo trang phục ${payload.name}.`)
      setCreateOpen(false)
      setCreateForm(emptyCreateForm)
      await loadSkins()
    } catch (requestError) {
      notify.error(apiError(requestError, 'Không thể tạo trang phục.'))
    } finally {
      setCreating(false)
    }
  }

  const updateChanges = useMemo<UpdateStoreSkinRequest>(() => {
    if (!editing) return {}
    const changes: UpdateStoreSkinRequest = {}
    const name = editForm.name.trim()
    const price = Number(editForm.price)
    if (name && name !== editing.name) changes.name = name
    if (Number.isInteger(price) && price >= 0 && price !== editing.price) changes.price = price
    if (editForm.stock !== '') {
      const stock = Number(editForm.stock)
      if (Number.isInteger(stock) && stock >= 0 && stock !== editing.stock) changes.stock = stock
    }
    if (editForm.isActive !== editing.isActive) changes.isActive = editForm.isActive
    return changes
  }, [editForm, editing])

  const handleUpdate = async (event: FormEvent) => {
    event.preventDefault()
    if (!editing) return
    const price = Number(editForm.price)
    if (!editForm.name.trim()) return notify.error('Tên trang phục không được để trống.')
    if (!Number.isInteger(price) || price < 0) return notify.error('Giá phải là số nguyên không âm.')
    if (editForm.stock !== '' && (!Number.isInteger(Number(editForm.stock)) || Number(editForm.stock) < 0)) return notify.error('Tồn kho phải là số nguyên không âm.')
    if (!Object.keys(updateChanges).length) return notify.info('Chưa có thay đổi nào để lưu.')

    setSaving(true)
    try {
      await storeSkinsApi.update(editing.skinId, updateChanges)
      notify.success(`Đã cập nhật ${editing.name}.`)
      setEditing(null)
      await loadSkins()
    } catch (requestError) {
      notify.error(apiError(requestError, 'Không thể cập nhật trang phục.'))
    } finally {
      setSaving(false)
    }
  }

  const reactivate = async (skin: StoreSkin) => {
    setTogglingId(skin.skinId)
    try {
      await storeSkinsApi.update(skin.skinId, { isActive: true })
      notify.success(`Đã mở bán lại ${skin.name}.`)
      await loadSkins()
    } catch (requestError) {
      notify.error(apiError(requestError, 'Không thể mở bán lại trang phục.'))
    } finally {
      setTogglingId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      if (deleteMode === 'permanent') await storeSkinsApi.deletePermanently(deleteTarget.skinId)
      else await storeSkinsApi.hide(deleteTarget.skinId)
      notify.success(deleteMode === 'permanent' ? `Đã xóa vĩnh viễn ${deleteTarget.name}.` : `Đã ẩn ${deleteTarget.name}.`)
      setDeleteTarget(null)
      await loadSkins()
    } catch (requestError) {
      notify.error(apiError(requestError, deleteMode === 'permanent' ? 'Không thể xóa vĩnh viễn trang phục.' : 'Không thể ẩn trang phục.'))
    } finally {
      setDeleting(false)
    }
  }

  const askDelete = (skin: StoreSkin, mode: DeleteMode) => { setDeleteTarget(skin); setDeleteMode(mode) }

  const statCards: Array<{ label: string; value: number; icon: LucideIcon; color: string }> = [
    { label: 'Tổng trang phục', value: stats.total, icon: Shirt, color: 'text-white' },
    { label: 'Đang bán', value: stats.active, icon: Eye, color: 'text-emerald-300' },
    { label: 'Đã ẩn', value: stats.hidden, icon: EyeOff, color: 'text-rose-300' },
    { label: 'Vai Bố', value: stats.dad, icon: Users, color: 'text-sky-300' },
    { label: 'Vai Con', value: stats.child, icon: Users, color: 'text-fuchsia-300' },
  ]

  return <div className="space-y-6">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400/70"><Shirt className="h-3.5 w-3.5" /> Admin / Store</div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Quản lý trang phục</h1>
        <p className="mt-1 text-xs text-slate-400">Quản lý danh mục skin dành cho vai Bố và Con trong cửa hàng.</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => void loadSkins()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-200 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới</button>
        <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2.5 text-xs font-extrabold text-slate-950"><Plus className="h-4 w-4" /> Tạo trang phục</button>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {statCards.map(({ label, value, icon: Icon, color }) => <MagicCard key={label} interactive={false} className="!rounded-xl !p-4">
        <div className="flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p><Icon className={`h-4 w-4 ${color}`} /></div>
        <p className={`mt-1 text-2xl font-black ${color}`}>{value.toLocaleString('vi-VN')}</p>
      </MagicCard>)}
    </div>

    {error && <div className="flex items-center gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"><ShieldAlert className="h-4 w-4" />{error}</div>}

    <MagicCard interactive={false} className="overflow-hidden !p-0">
      <div className="grid gap-3 border-b border-white/[0.07] p-4 md:grid-cols-[1fr_180px_180px]">
        <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input className={`${inputClass} pl-10`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên hoặc skinId..." /></div>
        <select className={inputClass} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}><option value="all">Tất cả vai</option><option value="Dad">Vai Bố</option><option value="Child">Vai Con</option></select>
        <select className={inputClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}><option value="all">Tất cả trạng thái</option><option value="active">Đang bán</option><option value="hidden">Đã ẩn</option></select>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[940px] text-left text-xs">
        <thead className="border-b border-white/[0.07] bg-white/[0.02] text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Trang phục</th><th className="px-4 py-3">Vai</th><th className="px-4 py-3">Giá</th><th className="px-4 py-3">Tồn kho</th><th className="px-4 py-3">Trạng thái</th><th className="px-5 py-3 text-right">Thao tác</th></tr></thead>
        <tbody className="divide-y divide-white/[0.05]">
          {loading ? <tr><td colSpan={6} className="px-5 py-16 text-center text-slate-500"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-amber-400" />Đang tải trang phục...</td></tr>
          : filtered.length === 0 ? <tr><td colSpan={6} className="px-5 py-16 text-center text-slate-500"><Package className="mx-auto mb-2 h-6 w-6" />Không có trang phục phù hợp.</td></tr>
          : filtered.map((skin) => <tr key={skin.skinId} className="hover:bg-white/[0.025]">
            <td className="px-5 py-4"><p className="font-bold text-slate-100">{skin.name}</p><p className="mt-1 font-mono text-[10px] text-slate-500">{skin.skinId}</p></td>
            <td className="px-4 py-4"><span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${roleClass(skin.role)}`}>{skin.role === 'Dad' ? 'Bố' : 'Con'}</span></td>
            <td className="px-4 py-4 font-semibold text-amber-300">{priceLabel(skin.price)}</td>
            <td className="px-4 py-4 text-slate-300">{skin.stock == null ? '—' : skin.stock.toLocaleString('vi-VN')}</td>
            <td className="px-4 py-4"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${skin.isActive ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>{skin.isActive ? 'Đang bán' : 'Đã ẩn'}</span></td>
            <td className="px-5 py-4"><div className="flex justify-end gap-1.5">
              <button type="button" onClick={() => void openDetail(skin.skinId)} className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/5" title="Xem chi tiết"><Eye className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => void openEdit(skin.skinId)} disabled={detailLoading} className="rounded-lg border border-amber-400/20 p-2 text-amber-300 hover:bg-amber-400/10 disabled:opacity-40" title="Chỉnh sửa"><Pencil className="h-3.5 w-3.5" /></button>
              {skin.isActive ? <button type="button" onClick={() => askDelete(skin, 'hide')} className="rounded-lg border border-rose-400/20 p-2 text-rose-300 hover:bg-rose-400/10" title="Ẩn khỏi cửa hàng"><EyeOff className="h-3.5 w-3.5" /></button>
              : <button type="button" onClick={() => void reactivate(skin)} disabled={togglingId === skin.skinId} className="rounded-lg border border-emerald-400/20 p-2 text-emerald-300 hover:bg-emerald-400/10 disabled:opacity-40" title="Mở bán lại">{togglingId === skin.skinId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}</button>}
              <button type="button" onClick={() => askDelete(skin, 'permanent')} className="rounded-lg border border-rose-500/20 p-2 text-rose-400 hover:bg-rose-500/10" title="Xóa vĩnh viễn"><Trash2 className="h-3.5 w-3.5" /></button>
            </div></td>
          </tr>)}
        </tbody>
      </table></div>
      <div className="border-t border-white/[0.07] px-5 py-3 text-[11px] text-slate-500">Hiển thị {filtered.length}/{skins.length} trang phục · Danh sách được sắp xếp theo tên</div>
    </MagicCard>

    <Modal isOpen={createOpen} onClose={() => !creating && setCreateOpen(false)} title="Tạo trang phục mới" size="lg">
      <form onSubmit={handleCreate} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5"><span className="text-[11px] font-bold text-slate-400">Skin ID *</span><input className={`${inputClass} font-mono`} value={createForm.skinId} onChange={(e) => setCreateForm({ ...createForm, skinId: e.target.value })} placeholder="dad_skin_01" /></label>
          <label className="space-y-1.5"><span className="text-[11px] font-bold text-slate-400">Vai *</span><select className={inputClass} value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as SkinRole })}><option value="Dad">Bố (Dad)</option><option value="Child">Con (Child)</option></select></label>
        </div>
        <label className="block space-y-1.5"><span className="text-[11px] font-bold text-slate-400">Tên trang phục *</span><input className={inputClass} value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5"><span className="text-[11px] font-bold text-slate-400">Giá (Coins) *</span><input type="number" min="0" step="1" className={inputClass} value={createForm.price} onChange={(e) => setCreateForm({ ...createForm, price: e.target.value })} /></label>
          <label className="space-y-1.5"><span className="text-[11px] font-bold text-slate-400">Tồn kho (không bắt buộc)</span><input type="number" min="0" step="1" className={inputClass} value={createForm.stock} onChange={(e) => setCreateForm({ ...createForm, stock: e.target.value })} placeholder="Để trống nếu không khai báo" /></label>
        </div>
        <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-300"><input type="checkbox" checked={createForm.isActive} onChange={(e) => setCreateForm({ ...createForm, isActive: e.target.checked })} /> Bán ngay sau khi tạo</label>
        <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setCreateOpen(false)} disabled={creating} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300">Hủy</button><button type="submit" disabled={creating} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-50">{creating && <Loader2 className="h-4 w-4 animate-spin" />}Tạo trang phục</button></div>
      </form>
    </Modal>

    <Modal isOpen={detailOpen} onClose={() => setDetailOpen(false)} title="Chi tiết trang phục" size="md">
      {detailLoading ? <div className="py-12 text-center text-slate-500"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Đang tải...</div> : detail && <div className="space-y-4 text-sm">
        <div><p className="text-xs text-slate-500">Tên trang phục</p><p className="mt-1 font-bold text-white">{detail.name}</p></div>
        <div className="grid grid-cols-2 gap-4"><div><p className="text-xs text-slate-500">Skin ID</p><p className="mt-1 break-all font-mono text-amber-300">{detail.skinId}</p></div><div><p className="text-xs text-slate-500">Vai</p><p className="mt-1 text-white">{detail.role}</p></div><div><p className="text-xs text-slate-500">Giá</p><p className="mt-1 text-white">{priceLabel(detail.price)}</p></div><div><p className="text-xs text-slate-500">Tồn kho</p><p className="mt-1 text-white">{detail.stock == null ? 'Không khai báo' : detail.stock}</p></div></div>
        <div className="flex justify-end"><button type="button" onClick={() => { setDetailOpen(false); void openEdit(detail.skinId) }} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950"><Pencil className="h-3.5 w-3.5" />Chỉnh sửa</button></div>
      </div>}
    </Modal>

    <Modal isOpen={Boolean(editing)} onClose={() => !saving && setEditing(null)} title={editing ? `Chỉnh sửa · ${editing.skinId}` : 'Chỉnh sửa'} size="lg">
      {editing && <form onSubmit={handleUpdate} className="space-y-4">
        <div className="rounded-xl border border-sky-400/15 bg-sky-500/5 p-3 text-xs text-slate-400">Skin ID và vai là dữ liệu cố định, không được gửi trong yêu cầu cập nhật.</div>
        <label className="block space-y-1.5"><span className="text-[11px] font-bold text-slate-400">Tên trang phục</span><input className={inputClass} value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-1.5"><span className="text-[11px] font-bold text-slate-400">Giá (Coins)</span><input type="number" min="0" step="1" className={inputClass} value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: e.target.value })} /></label><label className="space-y-1.5"><span className="text-[11px] font-bold text-slate-400">Tồn kho</span><input type="number" min="0" step="1" className={inputClass} value={editForm.stock} onChange={(e) => setEditForm({ ...editForm, stock: e.target.value })} placeholder="Để trống: không thay đổi" /></label></div>
        <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-300"><input type="checkbox" checked={editForm.isActive} onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })} /> Đang bán</label>
        <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setEditing(null)} disabled={saving} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300">Hủy</button><button type="submit" disabled={saving || !Object.keys(updateChanges).length} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-40">{saving && <Loader2 className="h-4 w-4 animate-spin" />}Lưu thay đổi</button></div>
      </form>}
    </Modal>

    <Modal isOpen={Boolean(deleteTarget)} onClose={() => !deleting && setDeleteTarget(null)} title={deleteMode === 'permanent' ? 'Xóa vĩnh viễn trang phục?' : 'Ẩn trang phục?'} size="sm">
      {deleteTarget && <div className="space-y-4">
        <div className={`rounded-xl border p-3 text-xs leading-5 ${deleteMode === 'permanent' ? 'border-rose-500/25 bg-rose-500/10 text-rose-200' : 'border-amber-500/25 bg-amber-500/10 text-amber-100'}`}>
          {deleteMode === 'permanent' ? <>Thao tác này xóa <strong>{deleteTarget.name}</strong> khỏi database và không thể hoàn tác. Backend sẽ từ chối nếu đã có người mua skin này.</> : <><strong>{deleteTarget.name}</strong> sẽ ngừng bán, nhưng người đã mua vẫn có thể sử dụng. Bạn có thể mở bán lại sau.</>}
        </div>
        <div className="flex gap-2"><button type="button" onClick={() => setDeleteTarget(null)} disabled={deleting} className="flex-1 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300">Hủy</button><button type="button" onClick={() => void confirmDelete()} disabled={deleting} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50">{deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : deleteMode === 'permanent' ? <Trash2 className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}{deleteMode === 'permanent' ? 'Xóa vĩnh viễn' : 'Xác nhận ẩn'}</button></div>
      </div>}
    </Modal>
  </div>
}
