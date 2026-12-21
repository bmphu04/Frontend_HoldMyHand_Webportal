import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import {
  Award,
  Check,
  EyeOff,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'

import { achievementsApi } from '@/api'
import { Modal } from '@/components/ui'
import { notify } from '@/lib/toast'
import type {
  Achievement,
  AchievementCondition,
  AchievementStatDefinition,
} from '@/types'

interface AchievementForm {
  name: string
  code: string
  description: string
  iconUrl: string
  statKey: string
  threshold: string
  isActive: boolean
  isHidden: boolean
}

const EMPTY_FORM: AchievementForm = {
  name: '',
  code: '',
  description: '',
  iconUrl: '',
  statKey: '',
  threshold: '1',
  isActive: true,
  isHidden: false,
}

const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key)

function firstNumber(source: Record<string, unknown>, keys: string[], fallback = 0): number {
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
  }
  return fallback
}

function achievementName(achievement: Achievement) {
  return achievement.name || achievement.title || 'Thành tựu chưa đặt tên'
}

function achievementCode(achievement: Achievement) {
  return achievement.code || achievement.key || achievement.id
}

function achievementStatKey(achievement: Achievement) {
  return achievement.statKey || achievement.condition?.statKey || achievement.condition?.key || ''
}

function achievementThreshold(achievement: Achievement) {
  const condition = achievement.condition ?? {}
  return firstNumber(
    condition as Record<string, unknown>,
    ['threshold', 'targetValue', 'requiredValue', 'value'],
    firstNumber(achievement, ['threshold', 'targetValue', 'requiredValue'], 0),
  )
}

function achievementHidden(achievement: Achievement) {
  return achievement.isHidden ?? achievement.hidden ?? achievement.isSecret ?? false
}

function achievementUnlockCount(achievement: Achievement) {
  return achievement.unlockedCount ?? achievement.unlockCount ?? achievement.awardedCount ?? 0
}

function statKey(stat: AchievementStatDefinition) {
  return stat.key || stat.statKey || stat.id || stat.name || ''
}

function statLabel(stat: AchievementStatDefinition) {
  return stat.label || stat.name || statKey(stat)
}

function formFromAchievement(achievement: Achievement): AchievementForm {
  return {
    name: achievementName(achievement),
    code: achievement.code || achievement.key || '',
    description: achievement.description || '',
    iconUrl: achievement.iconUrl || achievement.icon || '',
    statKey: achievementStatKey(achievement),
    threshold: String(achievementThreshold(achievement)),
    isActive: achievement.isActive ?? true,
    isHidden: achievementHidden(achievement),
  }
}

function assignField(
  payload: Record<string, unknown>,
  source: Record<string, unknown>,
  aliases: string[],
  fallback: string,
  value: unknown,
) {
  payload[aliases.find((key) => own(source, key)) ?? fallback] = value
}

function payloadFromForm(form: AchievementForm, source?: Achievement): Record<string, unknown> {
  const reference = (source ?? {}) as Record<string, unknown>
  const payload: Record<string, unknown> = {}
  assignField(payload, reference, ['name', 'title'], 'name', form.name.trim())
  if (form.code.trim() || source?.code || source?.key) {
    assignField(payload, reference, ['code', 'key'], 'code', form.code.trim())
  }
  assignField(payload, reference, ['description'], 'description', form.description.trim())
  if (form.iconUrl.trim() || source?.iconUrl || source?.icon) {
    assignField(payload, reference, ['iconUrl', 'icon'], 'iconUrl', form.iconUrl.trim())
  }

  const threshold = Number(form.threshold)
  if (source?.condition && typeof source.condition === 'object') {
    const condition: AchievementCondition = { ...source.condition }
    assignField(condition, condition, ['statKey', 'key'], 'statKey', form.statKey)
    assignField(
      condition,
      condition,
      ['threshold', 'targetValue', 'requiredValue', 'value'],
      'threshold',
      threshold,
    )
    payload.condition = condition
  } else {
    assignField(payload, reference, ['statKey'], 'statKey', form.statKey)
    assignField(
      payload,
      reference,
      ['threshold', 'targetValue', 'requiredValue'],
      'threshold',
      threshold,
    )
  }

  assignField(payload, reference, ['isActive'], 'isActive', form.isActive)
  assignField(payload, reference, ['isHidden', 'hidden', 'isSecret'], 'isHidden', form.isHidden)
  return payload
}

function requestMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback
  const message = error.response?.data?.message
  return typeof message === 'string' ? message : fallback
}

export default function AchievementManagement() {
  const navigate = useNavigate()
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [stats, setStats] = useState<AchievementStatDefinition[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Achievement | null>(null)
  const [form, setForm] = useState<AchievementForm>(EMPTY_FORM)
  const [detailLoading, setDetailLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleForbidden = useCallback(() => navigate('/', { replace: true }), [navigate])

  const loadData = useCallback(async (forceRefresh = false) => {
    setLoading(true)
    setLoadError('')
    try {
      const [achievementData, statData] = await Promise.all([
        achievementsApi.getAll(forceRefresh),
        achievementsApi.getStats(forceRefresh),
      ])
      setAchievements(achievementData)
      setStats(statData)
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 403) handleForbidden()
      else setLoadError(requestMessage(error, 'Không thể tải dữ liệu thành tựu.'))
    } finally {
      setLoading(false)
    }
  }, [handleForbidden])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredAchievements = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('vi')
    if (!keyword) return achievements
    return achievements.filter((achievement) =>
      [achievementName(achievement), achievementCode(achievement), achievement.description, achievementStatKey(achievement)]
        .some((value) => String(value ?? '').toLocaleLowerCase('vi').includes(keyword)),
    )
  }, [achievements, search])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...EMPTY_FORM, statKey: statKey(stats[0] ?? {}) })
    setModalOpen(true)
  }

  const openEdit = async (achievement: Achievement) => {
    setEditing(achievement)
    setForm(formFromAchievement(achievement))
    setModalOpen(true)
    setDetailLoading(true)
    try {
      const detail = await achievementsApi.getById(achievement.id)
      setEditing(detail)
      setForm(formFromAchievement(detail))
    } catch (error) {
      notify.error(requestMessage(error, 'Không thể tải chi tiết thành tựu.'))
    } finally {
      setDetailLoading(false)
    }
  }

  const saveAchievement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const threshold = Number(form.threshold)
    if (!form.name.trim() || !form.statKey || !Number.isFinite(threshold) || threshold < 0) {
      notify.warning('Vui lòng nhập đủ tên, chỉ số điều kiện và ngưỡng hợp lệ.')
      return
    }

    setSaving(true)
    try {
      const payload = payloadFromForm(form, editing ?? undefined)
      const saved = editing
        ? await achievementsApi.update(editing.id, payload)
        : await achievementsApi.create(payload)
      setAchievements((current) => {
        const exists = current.some((item) => item.id === saved.id)
        return exists ? current.map((item) => item.id === saved.id ? saved : item) : [saved, ...current]
      })
      setModalOpen(false)
      notify.success(editing ? 'Đã cập nhật thành tựu.' : 'Đã tạo thành tựu mới.')
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 403) handleForbidden()
      else notify.error(requestMessage(error, 'Không thể lưu thành tựu.'))
    } finally {
      setSaving(false)
    }
  }

  const deleteAchievement = async (achievement: Achievement) => {
    if (!window.confirm(`Xóa thành tựu “${achievementName(achievement)}”?`)) return
    setDeletingId(achievement.id)
    try {
      await achievementsApi.delete(achievement.id)
      setAchievements((current) => current.filter((item) => item.id !== achievement.id))
      notify.success('Đã xóa thành tựu.')
    } catch (error) {
      notify.error(requestMessage(error, 'Không thể xóa thành tựu.'))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-300/70">Moderator tools</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Quản lý Thành tựu</h1>
          <p className="mt-2 text-sm text-slate-400">Tạo điều kiện mở khóa, bật tắt và quản lý danh sách thành tựu.</p>
        </div>
        <button type="button" onClick={() => void loadData(true)} disabled={loading} className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-white/10 px-3 text-xs font-bold text-slate-300 hover:border-amber-400/40 hover:text-amber-200 disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </header>

      {loadError && <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">{loadError}</div>}

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm tên, mã hoặc chỉ số..." className="h-10 w-full rounded-lg border border-white/10 bg-[#090d16] pl-10 pr-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-amber-400/50" />
          </label>
          <button type="button" onClick={openCreate} disabled={loading || stats.length === 0} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50">
            <Plus className="h-4 w-4" /> Tạo thành tựu
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-400"><LoaderCircle className="mx-auto mb-3 h-5 w-5 animate-spin text-amber-300" />Đang tải thành tựu...</div>
        ) : stats.length === 0 ? (
          <div className="rounded-xl border border-dashed border-amber-400/20 p-5 text-sm text-amber-100">Backend chưa trả về chỉ số điều kiện. Chức năng tạo mới được tạm khóa, nhưng bạn vẫn có thể xem và sửa thành tựu hiện có.</div>
        ) : null}

        {!loading && (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {filteredAchievements.map((achievement) => {
              const active = achievement.isActive ?? true
              const hidden = achievementHidden(achievement)
              return (
                <article key={achievement.id} className="rounded-xl border border-white/[0.08] bg-[#0c111c]/90 p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-300/20 bg-amber-300/10 text-amber-200"><Award className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-extrabold text-white">{achievementName(achievement)}</h2>
                        {!active && <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">Đang tắt</span>}
                        {hidden && <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-300"><EyeOff className="h-3 w-3" />Ẩn</span>}
                      </div>
                      <p className="mt-1 break-all font-mono text-[10px] text-slate-500">{achievementCode(achievement)}</p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-400">{achievement.description || 'Chưa có mô tả.'}</p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-lg bg-white/[0.03] px-3 py-2 text-slate-400">Điều kiện <span className="mt-0.5 block font-mono text-slate-200">{achievementStatKey(achievement) || '—'} ≥ {achievementThreshold(achievement)}</span></div>
                    <div className="rounded-lg bg-white/[0.03] px-3 py-2 text-slate-400">Đã mở <span className="mt-0.5 block font-mono text-emerald-300">{achievementUnlockCount(achievement)} người</span></div>
                  </div>
                  <div className="mt-4 flex justify-end gap-2 border-t border-white/[0.06] pt-3">
                    <button type="button" onClick={() => void openEdit(achievement)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 px-2.5 text-xs font-bold text-slate-300 hover:border-amber-400/40 hover:text-amber-200"><Pencil className="h-3 w-3" />Sửa</button>
                    <button type="button" disabled={deletingId === achievement.id} onClick={() => void deleteAchievement(achievement)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-rose-500/30 px-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/10 disabled:opacity-50">{deletingId === achievement.id ? <LoaderCircle className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}Xóa</button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
        {!loading && filteredAchievements.length === 0 && <div className="rounded-xl border border-dashed border-white/10 py-12 text-center text-sm text-slate-500">Không tìm thấy thành tựu phù hợp.</div>}
      </div>

      <Modal isOpen={modalOpen} onClose={() => { if (!saving) setModalOpen(false) }} title={editing ? 'Chỉnh sửa thành tựu' : 'Tạo thành tựu'} size="xl">
        <form onSubmit={saveAchievement} className="space-y-4">
          {detailLoading && <div className="flex items-center gap-2 text-xs text-amber-200"><LoaderCircle className="h-3.5 w-3.5 animate-spin" />Đang tải dữ liệu mới nhất...</div>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5"><span className="text-xs font-bold text-slate-300">Tên thành tựu *</span><input required value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="h-10 w-full rounded-lg border border-white/10 bg-[#080c14] px-3 text-sm text-white outline-none focus:border-amber-400/50" /></label>
            <label className="space-y-1.5"><span className="text-xs font-bold text-slate-300">Mã thành tựu</span><input value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} placeholder="FIRST_WIN" className="h-10 w-full rounded-lg border border-white/10 bg-[#080c14] px-3 font-mono text-sm text-white outline-none focus:border-amber-400/50" /></label>
          </div>
          <label className="block space-y-1.5"><span className="text-xs font-bold text-slate-300">Mô tả</span><textarea rows={3} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} className="w-full resize-y rounded-lg border border-white/10 bg-[#080c14] px-3 py-2 text-sm text-white outline-none focus:border-amber-400/50" /></label>
          <label className="block space-y-1.5"><span className="text-xs font-bold text-slate-300">URL biểu tượng</span><input type="url" value={form.iconUrl} onChange={(event) => setForm((current) => ({ ...current, iconUrl: event.target.value }))} placeholder="https://..." className="h-10 w-full rounded-lg border border-white/10 bg-[#080c14] px-3 text-sm text-white outline-none focus:border-amber-400/50" /></label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5"><span className="text-xs font-bold text-slate-300">Chỉ số điều kiện *</span><select required value={form.statKey} onChange={(event) => setForm((current) => ({ ...current, statKey: event.target.value }))} className="h-10 w-full rounded-lg border border-white/10 bg-[#080c14] px-3 text-sm text-white outline-none focus:border-amber-400/50"><option value="">Chọn chỉ số</option>{stats.map((stat) => <option key={statKey(stat)} value={statKey(stat)}>{statLabel(stat)}</option>)}</select></label>
            <label className="space-y-1.5"><span className="text-xs font-bold text-slate-300">Ngưỡng mở khóa *</span><input required type="number" min={0} step="any" value={form.threshold} onChange={(event) => setForm((current) => ({ ...current, threshold: event.target.value }))} className="h-10 w-full rounded-lg border border-white/10 bg-[#080c14] px-3 text-sm text-white outline-none focus:border-amber-400/50" /></label>
          </div>
          <div className="flex flex-wrap gap-5 rounded-lg border border-white/[0.07] bg-white/[0.02] p-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-300"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} className="h-4 w-4 accent-amber-400" />Đang hoạt động</label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-300"><input type="checkbox" checked={form.isHidden} onChange={(event) => setForm((current) => ({ ...current, isHidden: event.target.checked }))} className="h-4 w-4 accent-violet-400" />Ẩn với người chơi chưa mở</label>
          </div>
          <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-4"><button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="h-9 rounded-lg border border-white/10 px-3 text-xs font-bold text-slate-300 hover:text-white">Hủy</button><button type="submit" disabled={saving || detailLoading} className="inline-flex h-9 items-center gap-2 rounded-lg bg-amber-400 px-4 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-50">{saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}{saving ? 'Đang lưu...' : 'Lưu thành tựu'}</button></div>
        </form>
      </Modal>
    </div>
  )
}
