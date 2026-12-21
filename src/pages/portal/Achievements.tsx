import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  Award,
  CheckCircle2,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Search,
  Sparkles,
  Target,
} from 'lucide-react'

import { achievementsApi } from '@/api'
import type { Achievement } from '@/types'

type Filter = 'all' | 'unlocked' | 'locked'
type RawRecord = Record<string, unknown>

interface PlayerAchievement {
  achievement: Achievement
  unlocked: boolean
  unlockedAt?: string
  current: number
  target: number
  percentage: number
}

const asRecord = (value: unknown): RawRecord | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as RawRecord
    : null

function firstString(source: RawRecord, keys: string[]) {
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'string') return value
  }
  return ''
}

function firstNumber(source: RawRecord, keys: string[], fallback = 0) {
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
  }
  return fallback
}

function achievementName(achievement: Achievement) {
  return achievement.name || achievement.title || 'Thành tựu'
}

function achievementCode(achievement: Achievement) {
  return achievement.code || achievement.key || achievement.id
}

function achievementTarget(achievement: Achievement) {
  const condition = asRecord(achievement.condition) ?? {}
  return firstNumber(
    condition,
    ['threshold', 'targetValue', 'requiredValue', 'value'],
    firstNumber(achievement, ['threshold', 'targetValue', 'requiredValue'], 1),
  )
}

function achievementHidden(achievement: Achievement) {
  return achievement.isHidden ?? achievement.hidden ?? achievement.isSecret ?? false
}

function extractItems(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  const root = asRecord(payload)
  if (!root) return []
  for (const key of ['achievements', 'items', 'data']) {
    const value = root[key]
    if (Array.isArray(value)) return value
    const nested = asRecord(value)
    if (nested) {
      const nestedItems = extractItems(nested)
      if (nestedItems.length > 0) return nestedItems
    }
  }
  return []
}

function normalizeAchievement(item: unknown, index: number): PlayerAchievement | null {
  const wrapper = asRecord(item)
  if (!wrapper) return null
  const nestedAchievement = asRecord(wrapper.achievement)
  const rawAchievement = nestedAchievement ?? wrapper
  const id = firstString(rawAchievement, ['id', 'achievementId', '_id']) || firstString(wrapper, ['achievementId', 'id'])
  if (!id) return null

  const achievement = { ...rawAchievement, id } as Achievement
  const progress = asRecord(wrapper.progress) ?? asRecord(rawAchievement.progress) ?? {}
  const target = Math.max(
    0,
    firstNumber(progress, ['target', 'targetValue', 'requiredValue', 'threshold'], achievementTarget(achievement)),
  )
  const current = Math.max(
    0,
    firstNumber(progress, ['current', 'currentValue', 'value'], firstNumber(wrapper, ['currentValue', 'statValue', 'value'], 0)),
  )
  const explicitPercentage = firstNumber(progress, ['percentage', 'percent'], firstNumber(wrapper, ['percentage', 'percent'], -1))
  const percentage = explicitPercentage >= 0
    ? Math.min(100, explicitPercentage <= 1 ? explicitPercentage * 100 : explicitPercentage)
    : target > 0
      ? Math.min(100, (current / target) * 100)
      : 0
  const unlockedAt = firstString(wrapper, ['unlockedAt', 'grantedAt', 'achievedAt']) || firstString(rawAchievement, ['unlockedAt', 'grantedAt', 'achievedAt'])
  const explicitUnlocked = wrapper.isUnlocked ?? wrapper.unlocked ?? wrapper.achieved
  const unlocked = typeof explicitUnlocked === 'boolean'
    ? explicitUnlocked
    : Boolean(unlockedAt) || percentage >= 100

  return {
    achievement: { ...achievement, id: achievement.id || `achievement-${index}` },
    unlocked,
    unlockedAt: unlockedAt || undefined,
    current,
    target,
    percentage: unlocked ? 100 : percentage,
  }
}

function formatUnlockedDate(value?: string) {
  if (!value) return 'Đã mở khóa'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Đã mở khóa'
  return `Mở khóa ${date.toLocaleDateString('vi-VN')}`
}

function requestMessage(error: unknown) {
  if (!axios.isAxiosError(error)) return 'Không thể tải thành tựu của bạn.'
  if (error.response?.status === 404) {
    return 'Backend chưa cung cấp endpoint thành tựu dành cho người chơi.'
  }
  const message = error.response?.data?.message
  return typeof message === 'string' ? message : 'Không thể tải thành tựu của bạn.'
}

export default function PortalAchievements() {
  const [achievements, setAchievements] = useState<PlayerAchievement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')

  const loadData = useCallback(async (forceRefresh = false) => {
    setLoading(true)
    setError('')
    try {
      const payload = await achievementsApi.getMine(forceRefresh)
      setAchievements(
        extractItems(payload)
          .map(normalizeAchievement)
          .filter((item): item is PlayerAchievement => item !== null),
      )
    } catch (loadError) {
      setError(requestMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const unlockedCount = achievements.filter((item) => item.unlocked).length
  const completion = achievements.length > 0
    ? Math.round((unlockedCount / achievements.length) * 100)
    : 0

  const filteredAchievements = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('vi')
    return achievements.filter((item) => {
      if (filter === 'unlocked' && !item.unlocked) return false
      if (filter === 'locked' && item.unlocked) return false
      if (!keyword) return true
      const secret = achievementHidden(item.achievement) && !item.unlocked
      if (secret) return 'thành tựu bí mật'.includes(keyword)
      return [achievementName(item.achievement), achievementCode(item.achievement), item.achievement.description]
        .some((value) => String(value ?? '').toLocaleLowerCase('vi').includes(keyword))
    })
  }, [achievements, filter, search])

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-mono font-bold uppercase tracking-[0.22em] text-amber-400">Achievement collection</p>
          <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">Thành tựu của tôi</h1>
          <p className="mt-2 text-sm text-slate-400">Theo dõi những cột mốc bạn đã đạt được trong hành trình co-op.</p>
        </div>
        <button type="button" onClick={() => void loadData(true)} disabled={loading} className="inline-flex h-9 items-center gap-2 self-start rounded-lg border border-white/10 px-3 text-xs font-bold text-slate-300 transition hover:border-amber-400/40 hover:text-amber-300 disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4"><Award className="h-5 w-5 text-amber-300" /><p className="mt-3 text-2xl font-black text-white">{achievements.length}</p><p className="text-xs text-slate-400">Tổng thành tựu</p></div>
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4"><CheckCircle2 className="h-5 w-5 text-emerald-300" /><p className="mt-3 text-2xl font-black text-white">{unlockedCount}</p><p className="text-xs text-slate-400">Đã mở khóa</p></div>
        <div className="rounded-xl border border-violet-400/20 bg-violet-400/[0.06] p-4"><Target className="h-5 w-5 text-violet-300" /><p className="mt-3 text-2xl font-black text-white">{completion}%</p><p className="text-xs text-slate-400">Hoàn thành bộ sưu tập</p></div>
      </section>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="tablist" aria-label="Lọc thành tựu" className="inline-flex self-start rounded-xl border border-white/10 bg-[#090d16]/80 p-1">
          {([
            ['all', 'Tất cả'],
            ['unlocked', 'Đã mở'],
            ['locked', 'Chưa mở'],
          ] as Array<[Filter, string]>).map(([value, label]) => (
            <button key={value} type="button" role="tab" aria-selected={filter === value} onClick={() => setFilter(value)} className={`h-9 rounded-lg px-4 text-xs font-bold transition ${filter === value ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'}`}>{label}</button>
          ))}
        </div>
        <label className="relative block w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm thành tựu..." className="h-10 w-full rounded-lg border border-white/10 bg-[#090d16] pl-10 pr-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-amber-400/50" />
        </label>
      </div>

      {loading ? (
        <div className="py-20 text-center text-sm text-slate-400"><LoaderCircle className="mx-auto mb-3 h-6 w-6 animate-spin text-amber-300" />Đang tải thành tựu...</div>
      ) : error ? (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200">{error}<button type="button" onClick={() => void loadData(true)} className="ml-2 font-bold underline underline-offset-2">Thử lại</button></div>
      ) : filteredAchievements.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 py-16 text-center"><Sparkles className="mx-auto h-8 w-8 text-slate-600" /><p className="mt-3 text-sm font-semibold text-slate-300">Chưa có thành tựu phù hợp</p><p className="mt-1 text-xs text-slate-500">Tiếp tục hành trình cùng đồng đội để mở khóa thêm cột mốc.</p></div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredAchievements.map((item) => {
            const hidden = achievementHidden(item.achievement) && !item.unlocked
            const title = hidden ? 'Thành tựu bí mật' : achievementName(item.achievement)
            const description = hidden ? 'Tiếp tục chơi để khám phá điều kiện mở khóa.' : item.achievement.description || 'Chưa có mô tả.'
            return (
              <article key={item.achievement.id} className={`relative overflow-hidden rounded-xl border p-5 ${item.unlocked ? 'border-amber-400/30 bg-gradient-to-br from-amber-400/[0.09] to-[#0d101b]' : 'border-white/[0.08] bg-[#0d101b]/90'}`}>
                {item.unlocked && <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-amber-400/10 blur-2xl" />}
                <div className="relative flex items-start gap-4">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${item.unlocked ? 'border-amber-300/30 bg-amber-300/15 text-amber-200' : 'border-white/10 bg-white/[0.04] text-slate-500'}`}>
                    {hidden ? <EyeOff className="h-5 w-5" /> : item.unlocked ? <Award className="h-6 w-6" /> : <LockKeyhole className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-extrabold text-white">{title}</h2>{item.unlocked && <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">Đã mở</span>}</div>
                    {!hidden && <p className="mt-0.5 break-all font-mono text-[9px] text-slate-600">{achievementCode(item.achievement)}</p>}
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{description}</p>
                  </div>
                </div>
                <div className="relative mt-5 border-t border-white/[0.07] pt-4">
                  <div className="mb-2 flex items-center justify-between text-[11px]"><span className={item.unlocked ? 'text-emerald-300' : 'text-slate-400'}>{item.unlocked ? formatUnlockedDate(item.unlockedAt) : 'Tiến độ'}</span><span className="font-mono text-slate-300">{Math.round(item.percentage)}%</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]"><div className={`h-full rounded-full transition-all ${item.unlocked ? 'bg-gradient-to-r from-amber-400 to-emerald-400' : 'bg-violet-400'}`} style={{ width: `${Math.max(0, Math.min(100, item.percentage))}%` }} /></div>
                  {!hidden && !item.unlocked && item.target > 0 && <p className="mt-2 text-right font-mono text-[10px] text-slate-500">{item.current} / {item.target}</p>}
                </div>
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}
