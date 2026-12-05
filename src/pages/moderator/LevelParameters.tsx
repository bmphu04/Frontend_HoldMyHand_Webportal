import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Gauge,
  Info,
  LoaderCircle,
  RotateCcw,
  Save,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { chaptersApi, questsApi } from '@/api'
import { notify } from '@/lib/toast'
import type { Chapter, LevelParam, Quest } from '@/types'

type ParamEntity = Chapter | Quest
type DraftValues = Record<string, string>

interface ParamBlockProps {
  entity: ParamEntity
  kind: 'chapter' | 'quest'
  title: string
  questKey?: string
  onReplace: (entity: ParamEntity) => void
  onDeleted: () => Promise<void>
  onForbidden: () => void
}

const valuesFromParams = (params: LevelParam[]): DraftValues =>
  Object.fromEntries(params.map((param) => [param.key, String(param.value)]))

const sameNumber = (first: number, second: number) =>
  Math.abs(first - second) < Number.EPSILON * Math.max(1, Math.abs(first), Math.abs(second))

function ParamBlock({
  entity,
  kind,
  title,
  questKey,
  onReplace,
  onDeleted,
  onForbidden,
}: ParamBlockProps) {
  const initialParams = entity.params ?? []
  const [baseline, setBaseline] = useState<LevelParam[]>(initialParams)
  const [draft, setDraft] = useState<DraftValues>(() => valuesFromParams(initialParams))
  const [resetKeys, setResetKeys] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const changedKeys = useMemo(
    () =>
      baseline
        .filter((param) => {
          const value = Number(draft[param.key])
          return resetKeys.has(param.key) || !Number.isFinite(value) || !sameNumber(value, param.value)
        })
        .map((param) => param.key),
    [baseline, draft, resetKeys],
  )

  const setValue = (key: string, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }))
    setResetKeys((current) => {
      if (!current.has(key)) return current
      const next = new Set(current)
      next.delete(key)
      return next
    })
    setError(null)
  }

  const resetParam = (param: LevelParam) => {
    setDraft((current) => ({ ...current, [param.key]: String(param.default) }))
    setResetKeys((current) => new Set(current).add(param.key))
    setError(null)
  }

  const cancelChanges = () => {
    setDraft(valuesFromParams(baseline))
    setResetKeys(new Set())
    setError(null)
  }

  const validate = (): string | null => {
    for (const param of baseline) {
      const value = Number(draft[param.key])
      if (draft[param.key]?.trim() === '' || !Number.isFinite(value)) {
        return `${param.label} phải là một số hợp lệ.`
      }
      if (value < param.min || value > param.max) {
        return `${param.label} phải nằm trong khoảng ${param.min}–${param.max}${param.unit ? ` ${param.unit}` : ''}.`
      }
    }

    const valueOf = (key: string) => Number(draft[key])
    if (
      kind === 'chapter' &&
      baseline.some((param) => param.key === 'bossSlowdownSpeed') &&
      baseline.some((param) => param.key === 'bossBaseSpeed') &&
      valueOf('bossSlowdownSpeed') > valueOf('bossBaseSpeed')
    ) {
      return 'Tốc độ boss khi bị chướng ngại cản không được lớn hơn tốc độ chạy của boss.'
    }
    if (
      questKey === 'mill' &&
      baseline.some((param) => param.key === 'millOpeningSeconds') &&
      baseline.some((param) => param.key === 'millCycleSeconds') &&
      valueOf('millOpeningSeconds') > valueOf('millCycleSeconds') - 1.5
    ) {
      return 'Thời gian khoảng hở phải nhỏ hơn hoặc bằng chu kỳ quay trừ 1.5 giây.'
    }
    return null
  }

  const refreshAfterConflict = async () => {
    const editedKeys = new Set(changedKeys)
    const fresh = kind === 'chapter'
      ? await chaptersApi.getById(entity.id)
      : await questsApi.getById(entity.id)
    const freshParams = fresh.params ?? []
    setBaseline(freshParams)
    setDraft((current) => {
      const next = valuesFromParams(freshParams)
      for (const param of freshParams) {
        if (editedKeys.has(param.key) && param.key in current) {
          next[param.key] = current[param.key]
        }
      }
      return next
    })
    setResetKeys((current) =>
      new Set(freshParams.filter((param) => current.has(param.key)).map((param) => param.key)),
    )
    onReplace(fresh)
  }

  const save = async () => {
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    if (changedKeys.length === 0) return

    const payload = Object.fromEntries(
      changedKeys.map((key) => [key, resetKeys.has(key) ? null : Number(draft[key])]),
    )
    setSaving(true)
    setError(null)
    try {
      const updated = kind === 'chapter'
        ? await chaptersApi.updateParams(entity.id, payload)
        : await questsApi.updateParams(entity.id, payload)
      const updatedParams = updated.params ?? []
      setBaseline(updatedParams)
      setDraft(valuesFromParams(updatedParams))
      setResetKeys(new Set())
      onReplace(updated)
      notify.success('Đã lưu. Áp dụng từ lần vào màn tiếp theo.')
    } catch (requestError) {
      if (!axios.isAxiosError(requestError)) {
        setError('Không thể lưu tham số. Vui lòng thử lại.')
        return
      }
      const status = requestError.response?.status
      if (status === 400) {
        const message = requestError.response?.data?.message
        setError(typeof message === 'string' ? message : 'Dữ liệu tham số không hợp lệ.')
      } else if (status === 403) {
        onForbidden()
      } else if (status === 404) {
        notify.error('Màn hoặc quest này đã bị xoá. Đang tải lại danh sách.')
        await onDeleted()
      } else if (status === 409) {
        try {
          await refreshAfterConflict()
          notify.warning('Dữ liệu vừa thay đổi, đã tải lại')
        } catch {
          setError('Không thể tải lại dữ liệu mới nhất. Vui lòng thử lại.')
        }
      } else {
        setError('Không thể lưu tham số. Vui lòng thử lại.')
      }
    } finally {
      setSaving(false)
    }
  }

  const millRotation = useMemo(() => {
    if (questKey !== 'mill') return null
    const cycle = Number(draft.millCycleSeconds)
    const opening = Number(draft.millOpeningSeconds)
    const rotatingSeconds = cycle - opening
    return Number.isFinite(rotatingSeconds) && rotatingSeconds > 0
      ? 360 / rotatingSeconds
      : null
  }, [draft, questKey])

  return (
    <section className="overflow-hidden rounded-xl border border-white/10 bg-[#0d1320]/90 shadow-xl shadow-black/10">
      <div className="flex flex-col gap-3 border-b border-white/[0.08] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-extrabold text-white sm:text-base">{title}</h3>
            {entity.isActive === false && (
              <span className="rounded-full border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-300">
                Đang tắt
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Thay đổi chỉ áp dụng từ lần vào màn tiếp theo.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            disabled={saving || changedKeys.length === 0}
            onClick={cancelChanges}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-bold text-slate-300 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Huỷ thay đổi
          </button>
          <button
            type="button"
            disabled={saving || changedKeys.length === 0}
            onClick={() => void save()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-400 px-3 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Lưu{changedKeys.length > 0 ? ` (${changedKeys.length})` : ''}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mx-5 mt-4 flex gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="divide-y divide-white/[0.06] px-5">
        {baseline.map((param) => {
          const numericValue = Number(draft[param.key])
          const isOverridden = Number.isFinite(numericValue) && !sameNumber(numericValue, param.default)
          const step = param.max - param.min >= 50 ? 1 : 0.05
          return (
            <div key={param.key} className="py-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={`${kind}-${entity.id}-${param.key}`} className="text-sm font-bold text-slate-100">
                      {param.label}{param.unit ? ` (${param.unit})` : ''}
                    </label>
                    <span title={param.key} aria-label={`Key: ${param.key}`} className="inline-flex cursor-help text-slate-500 hover:text-amber-300">
                      <Info className="h-3.5 w-3.5" />
                    </span>
                    {isOverridden && (
                      <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        Đã chỉnh
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {param.description || 'Không có mô tả.'}
                    <span className="ml-2 whitespace-nowrap text-slate-500">Mặc định: {param.default}{param.unit ? ` ${param.unit}` : ''}</span>
                  </p>
                </div>

                <div className="flex w-full flex-col gap-2 lg:w-[430px]">
                  <div className="flex items-center gap-3">
                    <input
                      aria-label={`${param.label} dạng thanh trượt`}
                      type="range"
                      min={param.min}
                      max={param.max}
                      step={step}
                      value={Number.isFinite(numericValue) ? numericValue : param.min}
                      onChange={(event) => setValue(param.key, event.target.value)}
                      className="h-2 min-w-0 flex-1 cursor-pointer accent-amber-400"
                    />
                    <input
                      id={`${kind}-${entity.id}-${param.key}`}
                      type="number"
                      min={param.min}
                      max={param.max}
                      step={step}
                      value={draft[param.key] ?? ''}
                      onChange={(event) => setValue(param.key, event.target.value)}
                      className="h-9 w-28 rounded-lg border border-white/10 bg-[#080c14] px-3 text-right font-mono text-sm text-white outline-none transition focus:border-amber-400/60"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{param.min}</span>
                    <button
                      type="button"
                      onClick={() => resetParam(param)}
                      className="font-semibold text-slate-400 transition hover:text-amber-300"
                    >
                      Về mặc định
                    </button>
                    <span>{param.max}</span>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {questKey === 'mill' && (
        <div className="mx-5 mb-5 flex items-center gap-2 rounded-lg border border-sky-400/20 bg-sky-400/[0.07] px-3 py-2.5 text-xs text-sky-200">
          <Gauge className="h-4 w-4 shrink-0" />
          <span>
            Tốc độ xoay ≈ {millRotation === null ? '—' : millRotation.toFixed(1)} °/giây
          </span>
        </div>
      )}
    </section>
  )
}

export default function LevelParameters() {
  const navigate = useNavigate()
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [quests, setQuests] = useState<Quest[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [collapsedChapterIds, setCollapsedChapterIds] = useState<Set<string>>(new Set())

  const handleForbidden = useCallback(() => navigate('/', { replace: true }), [navigate])

  const loadData = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [chapterData, questData] = await Promise.all([
        chaptersApi.getAll(),
        questsApi.getAllForLevelParams(),
      ])
      setChapters(
        chapterData
          .filter((chapter) => Boolean(chapter.scene))
          .sort((first, second) => first.orderIndex - second.orderIndex),
      )
      setQuests(
        questData
          .filter((quest) => (quest.params?.length ?? 0) > 0)
          .sort((first, second) => first.orderIndex - second.orderIndex),
      )
    } catch (requestError) {
      if (axios.isAxiosError(requestError) && requestError.response?.status === 403) {
        handleForbidden()
      } else {
        setLoadError('Không thể tải tham số màn chơi. Vui lòng thử lại.')
      }
    } finally {
      setLoading(false)
    }
  }, [handleForbidden])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const replaceChapter = (updated: ParamEntity) =>
    setChapters((current) => current.map((chapter) => chapter.id === updated.id ? updated as Chapter : chapter))
  const replaceQuest = (updated: ParamEntity) =>
    setQuests((current) => current.map((quest) => quest.id === updated.id ? updated as Quest : quest))
  const toggleChapter = (chapterId: string) =>
    setCollapsedChapterIds((current) => {
      const next = new Set(current)
      if (next.has(chapterId)) next.delete(chapterId)
      else next.add(chapterId)
      return next
    })

  if (loading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center text-sm text-slate-400">
        <LoaderCircle className="mr-2 h-5 w-5 animate-spin text-amber-300" />
        Đang tải tham số màn chơi...
      </div>
    )
  }

  return (
    <div className="space-y-7">
      <header>
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-300/70">Moderator tools</p>
        <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Tham số màn chơi</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
          Điều chỉnh cân bằng cho lần bắt đầu màn tiếp theo. Trận đang chơi sẽ không bị ảnh hưởng.
        </p>
      </header>

      {loadError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {loadError}
          <button type="button" onClick={() => void loadData()} className="ml-2 font-bold underline underline-offset-2">Thử lại</button>
        </div>
      )}

      {!loadError && chapters.length === 0 && (
        <div className="rounded-xl border border-dashed border-white/10 py-12 text-center text-sm text-slate-400">
          Chưa có màn chơi thật nào có tham số để hiển thị.
        </div>
      )}

      {chapters.map((chapter, chapterIndex) => {
        const chapterQuests = quests
          .filter((quest) => quest.chapterId === chapter.id)
          .sort((first, second) => first.orderIndex - second.orderIndex)
        const isCollapsed = collapsedChapterIds.has(chapter.id)
        const panelId = `chapter-params-${chapter.id}`
        return (
          <article key={chapter.id} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/20 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-black text-amber-200">
                  Màn {chapterIndex + 1} · {chapter.name}
                </h2>
                {chapter.isActive === false && (
                  <span className="rounded-full border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-300">Đang tắt</span>
                )}
              </div>
              <button
                type="button"
                aria-expanded={!isCollapsed}
                aria-controls={panelId}
                onClick={() => toggleChapter(chapter.id)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-bold text-slate-300 transition hover:border-amber-400/40 hover:text-amber-200"
              >
                {isCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                {isCollapsed ? 'Hiện thông số' : 'Ẩn thông số'}
              </button>
            </div>

            <div id={panelId} hidden={isCollapsed} className="space-y-4">
              {(chapter.params?.length ?? 0) > 0 && (
                <ParamBlock
                  entity={chapter}
                  kind="chapter"
                  title="Tham số chung của màn"
                  onReplace={replaceChapter}
                  onDeleted={loadData}
                  onForbidden={handleForbidden}
                />
              )}

              {chapterQuests.map((quest) => (
                <ParamBlock
                  key={quest.id}
                  entity={quest}
                  kind="quest"
                  title={quest.name}
                  questKey={quest.questKey}
                  onReplace={replaceQuest}
                  onDeleted={loadData}
                  onForbidden={handleForbidden}
                />
              ))}
            </div>
          </article>
        )
      })}
    </div>
  )
}
