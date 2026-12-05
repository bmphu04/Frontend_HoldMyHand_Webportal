import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { chaptersApi, questsApi } from '@/api'
import LevelParameters from './LevelParameters'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  LoaderCircle,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  ScrollText,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import { notify } from '@/lib/toast'
import type { Chapter, Quest } from '@/types'

type QuestFormData = Omit<Quest, 'id'>

function createEmptyQuest(chapterId: string, orderIndex: number): QuestFormData {
  return {
    name: '',
    description: '',
    questType: 'Side',
    orderIndex,
    chapterId,
    isActive: true,
  }
}

function ChapterQuestManager() {
  const navigate = useNavigate()
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [chaptersLoading, setChaptersLoading] = useState(true)
  const [pageError, setPageError] = useState('')

  // Expanded chapters + cached quests per chapter
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({})
  const [questsByChapter, setQuestsByChapter] = useState<Record<string, Quest[]>>({})
  const [loadingQuestsByChapter, setLoadingQuestsByChapter] = useState<Record<string, boolean>>({})

  // Action loading states
  const [togglingChapterId, setTogglingChapterId] = useState<string | null>(null)
  const [deletingChapterId, setDeletingChapterId] = useState<string | null>(null)
  const [togglingQuestId, setTogglingQuestId] = useState<string | null>(null)
  const [deletingQuestId, setDeletingQuestId] = useState<string | null>(null)

  // Create / Edit quest modal
  const [modalOpen, setModalOpen] = useState(false)
  const [modalChapterId, setModalChapterId] = useState('')
  const [editingQuestId, setEditingQuestId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<QuestFormData>(() => createEmptyQuest('', 1))

  const loadChapters = useCallback(async () => {
    setChaptersLoading(true)
    setPageError('')
    try {
      const data = await chaptersApi.getAll()
      const sorted = [...data].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
      setChapters(sorted)
    } catch (error) {
      console.error(error)
      setPageError('Không thể tải danh sách màn chơi (chapters).')
    } finally {
      setChaptersLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadChapters()
  }, [loadChapters])

  const loadChapterQuests = useCallback(async (chapterId: string) => {
    setLoadingQuestsByChapter((prev) => ({ ...prev, [chapterId]: true }))
    try {
      const data = await questsApi.getByChapter(chapterId)
      const sorted = [...data].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
      setQuestsByChapter((prev) => ({ ...prev, [chapterId]: sorted }))
    } catch (error) {
      console.error(error)
      notify.error('Không thể tải danh sách quest của màn này.')
    } finally {
      setLoadingQuestsByChapter((prev) => ({ ...prev, [chapterId]: false }))
    }
  }, [])

  const handleToggleExpandQuests = (chapterId: string) => {
    const isCurrentlyOpen = Boolean(expandedChapters[chapterId])
    setExpandedChapters((prev) => ({ ...prev, [chapterId]: !isCurrentlyOpen }))
    if (!isCurrentlyOpen && questsByChapter[chapterId] === undefined) {
      void loadChapterQuests(chapterId)
    }
  }

  const handleToggleChapterActive = async (chapter: Chapter) => {
    const nextActive = !(chapter.isActive ?? true)
    setTogglingChapterId(chapter.id)
    try {
      const updated = await chaptersApi.update(chapter.id, {
        name: chapter.name,
        theme: chapter.theme,
        orderIndex: chapter.orderIndex,
        description: chapter.description,
        isActive: nextActive,
      })
      setChapters((prev) =>
        prev.map((c) =>
          c.id === chapter.id ? { ...c, ...updated, isActive: updated?.isActive ?? nextActive } : c
        )
      )
      notify.success(nextActive ? `Đã bật màn "${chapter.name}".` : `Đã tắt màn "${chapter.name}".`)
    } catch (error) {
      console.error(error)
      notify.error('Không thể cập nhật trạng thái màn chơi.')
    } finally {
      setTogglingChapterId(null)
    }
  }

  const handleDeleteChapter = async (chapter: Chapter) => {
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa màn "${chapter.name}"? Các quest thuộc màn này cũng có thể bị ảnh hưởng.`
      )
    ) {
      return
    }
    setDeletingChapterId(chapter.id)
    try {
      await chaptersApi.delete(chapter.id)
      setChapters((prev) => prev.filter((c) => c.id !== chapter.id))
      setExpandedChapters((prev) => {
        const next = { ...prev }
        delete next[chapter.id]
        return next
      })
      notify.success(`Đã xóa màn "${chapter.name}".`)
    } catch (error) {
      console.error(error)
      notify.error('Không thể xóa màn chơi.')
    } finally {
      setDeletingChapterId(null)
    }
  }

  const handleToggleQuestActive = async (chapterId: string, quest: Quest) => {
    const nextActive = !(quest.isActive ?? true)
    setTogglingQuestId(quest.id)
    try {
      const updated = await questsApi.update(quest.id, {
        name: quest.name,
        description: quest.description,
        questType: quest.questType,
        orderIndex: quest.orderIndex,
        chapterId: quest.chapterId || chapterId,
        isActive: nextActive,
      })
      setQuestsByChapter((prev) => ({
        ...prev,
        [chapterId]: (prev[chapterId] || []).map((q) =>
          q.id === quest.id ? { ...q, ...updated, isActive: updated?.isActive ?? nextActive } : q
        ),
      }))
      notify.success(nextActive ? `Đã bật quest "${quest.name}".` : `Đã tắt quest "${quest.name}".`)
    } catch (error) {
      console.error(error)
      notify.error('Không thể cập nhật trạng thái quest.')
    } finally {
      setTogglingQuestId(null)
    }
  }

  const handleDeleteQuest = async (chapterId: string, quest: Quest) => {
    if (!window.confirm(`Bạn có chắc muốn xóa quest "${quest.name}"?`)) return
    setDeletingQuestId(quest.id)
    try {
      await questsApi.delete(quest.id)
      setQuestsByChapter((prev) => ({
        ...prev,
        [chapterId]: (prev[chapterId] || []).filter((q) => q.id !== quest.id),
      }))
      notify.success(`Đã xóa quest "${quest.name}".`)
    } catch (error) {
      console.error(error)
      notify.error('Không thể xóa quest.')
    } finally {
      setDeletingQuestId(null)
    }
  }

  const openCreateModal = (chapterId: string) => {
    const existing = questsByChapter[chapterId] || []
    const nextOrder = existing.reduce((max, q) => Math.max(max, q.orderIndex ?? 0), 0) + 1
    setModalChapterId(chapterId)
    setEditingQuestId(null)
    setForm(createEmptyQuest(chapterId, nextOrder))
    setModalOpen(true)
  }

  const openEditModal = (chapterId: string, quest: Quest) => {
    setModalChapterId(chapterId)
    setEditingQuestId(quest.id)
    setForm({
      name: quest.name,
      description: quest.description,
      questType: quest.questType,
      orderIndex: quest.orderIndex,
      chapterId: quest.chapterId || chapterId,
      isActive: quest.isActive ?? true,
    })
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditingQuestId(null)
  }

  const saveQuest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || !modalChapterId) return

    const payload: QuestFormData = {
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      questType: form.questType.trim() || 'Side',
      orderIndex: Number(form.orderIndex),
      chapterId: modalChapterId,
    }

    setSaving(true)
    try {
      if (editingQuestId) {
        const updated = await questsApi.update(editingQuestId, payload)
        setQuestsByChapter((prev) => ({
          ...prev,
          [modalChapterId]: (prev[modalChapterId] || [])
            .map((q) => (q.id === updated.id ? updated : q))
            .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)),
        }))
        notify.success('Đã cập nhật quest.')
      } else {
        const created = await questsApi.create(payload)
        setQuestsByChapter((prev) => ({
          ...prev,
          [modalChapterId]: [...(prev[modalChapterId] || []), created].sort(
            (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)
          ),
        }))
        setExpandedChapters((prev) => ({ ...prev, [modalChapterId]: true }))
        notify.success('Đã tạo quest mới.')
      }
      setModalOpen(false)
      setEditingQuestId(null)
    } catch (error) {
      console.error(error)
      notify.error('Không thể lưu quest.')
    } finally {
      setSaving(false)
    }
  }

  const modalChapterName = chapters.find((c) => c.id === modalChapterId)?.name

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Quản lý Chapter &amp; Quest
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Bật/tắt màn chơi, mở rộng danh sách quest theo từng màn và thao tác nhanh
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadChapters()
            Object.keys(expandedChapters).forEach((chId) => {
              if (expandedChapters[chId]) void loadChapterQuests(chId)
            })
          }}
          disabled={chaptersLoading}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#121826] px-4 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400/40 hover:text-amber-300 disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${chaptersLoading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </header>

      {pageError && (
        <p
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          {pageError}
        </p>
      )}

      {chaptersLoading ? (
        <div role="status" className="py-16 text-center text-sm text-slate-400">
          <LoaderCircle className="mx-auto mb-3 h-5 w-5 animate-spin text-amber-300" />
          Đang tải danh sách màn chơi...
        </div>
      ) : chapters.length === 0 ? (
        <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#0c1019]/70 px-6 text-center">
          <Layers className="mb-3 h-8 w-8 text-slate-600" />
          <p className="text-sm font-semibold text-slate-300">Chưa có màn chơi nào</p>
          <p className="mt-1 text-xs text-slate-500">
            Hãy tạo màn chơi (chapter) trước khi quản lý quest.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {chapters.map((chapter) => {
            const chapterActive = chapter.isActive ?? true
            const isExpanded = Boolean(expandedChapters[chapter.id])
            const isLoadingQuests = Boolean(loadingQuestsByChapter[chapter.id])
            const chapterQuests = questsByChapter[chapter.id] || []
            const isTogglingChapter = togglingChapterId === chapter.id
            const isDeletingChapter = deletingChapterId === chapter.id

            return (
              <section
                key={chapter.id}
                className={`overflow-hidden rounded-xl border transition-all ${
                  chapterActive
                    ? 'border-white/10 bg-[#0f1422]/95'
                    : 'border-white/[0.06] bg-[#0b0e17]/80 opacity-80'
                }`}
              >
                {/* Chapter Header Row */}
                <div className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm sm:text-base font-extrabold text-white">
                        [#{chapter.orderIndex}] {chapter.name}{' '}
                        <span className="font-semibold text-amber-300/90">
                          (Theme: {chapter.theme || '—'})
                        </span>
                      </h2>
                      {!chapterActive && (
                        <span className="rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                          Đã tắt
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed break-words">
                      <span className="font-mono text-slate-500">ID: {chapter.id}</span>
                      {' | '}
                      <span>Mô tả: {chapter.description || '—'}</span>
                    </p>
                  </div>

                  {/* Chapter Action Buttons: Tắt màn | Xem/Đóng Quests | Xoá */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isTogglingChapter}
                      onClick={() => void handleToggleChapterActive(chapter)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors disabled:opacity-50 ${
                        chapterActive
                          ? 'border-white/15 bg-white/[0.06] text-slate-200 hover:border-amber-400/50 hover:text-amber-300'
                          : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                      }`}
                    >
                      {isTogglingChapter ? (
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Power className="h-3.5 w-3.5" />
                      )}
                      {chapterActive ? 'Tắt màn' : 'Bật màn'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleExpandQuests(chapter.id)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
                        isExpanded
                          ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                          : 'border-white/15 bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'
                      }`}
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" />
                          Đóng Quests
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" />
                          Xem Quests
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isDeletingChapter}
                      onClick={() => void handleDeleteChapter(chapter)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-bold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      {isDeletingChapter ? (
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Xoá
                    </button>
                  </div>
                </div>

                {/* Expanded Quests Panel */}
                {isExpanded && (
                  <div className="border-t border-white/10 bg-[#090d16]/90 px-5 py-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-xs font-bold text-amber-300/90">
                        --- Quests của {chapter.name} ({chapterQuests.length}) ---
                      </p>
                      <button
                        type="button"
                        onClick={() => openCreateModal(chapter.id)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-400 px-3 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-300"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Thêm Quest
                      </button>
                    </div>

                    {isLoadingQuests ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        <LoaderCircle className="mx-auto mb-2 h-4 w-4 animate-spin text-amber-300" />
                        Đang tải quests...
                      </div>
                    ) : chapterQuests.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-white/10 py-6 text-center">
                        <ScrollText className="mx-auto mb-2 h-6 w-6 text-slate-600" />
                        <p className="text-xs text-slate-400">
                          Chưa có quest nào trong màn này.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {chapterQuests.map((quest) => {
                          const questActive = quest.isActive ?? true
                          const isTogglingQuest = togglingQuestId === quest.id
                          const isDeletingQuest = deletingQuestId === quest.id

                          return (
                            <div
                              key={quest.id}
                              className={`flex flex-col gap-3 rounded-lg border px-4 py-3 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                                questActive
                                  ? 'border-white/[0.08] bg-[#111726]/90 hover:border-white/20'
                                  : 'border-white/[0.05] bg-[#0c101a]/70 opacity-70'
                              }`}
                            >
                              <div
                                onClick={() => navigate(`/moderator/quests/${quest.id}`)}
                                className="min-w-0 flex-1 cursor-pointer group"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-bold text-slate-100 group-hover:text-amber-300 transition-colors">
                                    • {quest.name}{' '}
                                    <span className="font-mono text-xs text-amber-400/90">
                                      [{quest.questType}]
                                    </span>
                                  </span>
                                  {!questActive && (
                                    <span className="rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                      Đã tắt
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-xs text-slate-400">
                                  Mô tả: {quest.description || '—'}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(chapter.id, quest)}
                                  title="Chỉnh sửa quest"
                                  className="inline-flex h-8 items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2.5 text-xs font-semibold text-slate-300 hover:border-amber-400/40 hover:text-amber-300 transition-colors"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Sửa
                                </button>

                                <button
                                  type="button"
                                  disabled={isTogglingQuest}
                                  onClick={() => void handleToggleQuestActive(chapter.id, quest)}
                                  className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                                    questActive
                                      ? 'border-white/15 bg-white/[0.06] text-slate-200 hover:border-amber-400/50 hover:text-amber-300'
                                      : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                  }`}
                                >
                                  {isTogglingQuest ? (
                                    <LoaderCircle className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Power className="h-3 w-3" />
                                  )}
                                  {questActive ? 'Tắt quest' : 'Bật quest'}
                                </button>

                                <button
                                  type="button"
                                  disabled={isDeletingQuest}
                                  onClick={() => void handleDeleteQuest(chapter.id, quest)}
                                  className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 text-xs font-bold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
                                >
                                  {isDeletingQuest ? (
                                    <LoaderCircle className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3 w-3" />
                                  )}
                                  Xoá Quest
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}

      {/* Create / Edit Quest Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="quest-dialog-title"
            className="my-auto w-full max-w-lg rounded-xl border border-white/10 bg-[#101621] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div>
                <h2 id="quest-dialog-title" className="text-base font-bold text-white">
                  {editingQuestId ? 'Chỉnh sửa quest' : 'Tạo quest mới'}
                </h2>
                <p className="mt-1 text-xs text-slate-400">{modalChapterName}</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Đóng biểu mẫu"
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={saveQuest} className="space-y-4 p-5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">Tên quest</span>
                <input
                  autoFocus
                  required
                  maxLength={120}
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, name: event.target.value }))
                  }
                  className="h-10 w-full rounded-md border border-white/10 bg-[#090d14] px-3 text-sm text-white outline-none transition-colors placeholder:text-slate-600 focus:border-amber-400/60"
                  placeholder="Nhập tên quest"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">Mô tả</span>
                <textarea
                  required
                  rows={3}
                  maxLength={1000}
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, description: event.target.value }))
                  }
                  className="w-full resize-y rounded-md border border-white/10 bg-[#090d14] px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-slate-600 focus:border-amber-400/60"
                  placeholder="Mô tả mục tiêu quest"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300">Loại quest</span>
                  <input
                    required
                    maxLength={60}
                    value={form.questType}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, questType: event.target.value }))
                    }
                    className="h-10 w-full rounded-md border border-white/10 bg-[#090d14] px-3 text-sm text-white outline-none transition-colors placeholder:text-slate-600 focus:border-amber-400/60"
                    placeholder="Main / Side"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300">Thứ tự</span>
                  <input
                    required
                    type="number"
                    min={0}
                    step={1}
                    value={form.orderIndex}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        orderIndex: Number(event.target.value),
                      }))
                    }
                    className="h-10 w-full rounded-md border border-white/10 bg-[#090d14] px-3 text-sm text-white outline-none transition-colors focus:border-amber-400/60"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2.5 pt-1 text-xs font-medium text-slate-300">
                <input
                  type="checkbox"
                  checked={form.isActive ?? true}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, isActive: event.target.checked }))
                  }
                  className="h-4 w-4 accent-amber-400"
                />
                Quest đang hoạt động
              </label>

              <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="h-9 rounded-md border border-white/10 px-3 text-xs font-semibold text-slate-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-amber-400 px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  {saving ? 'Đang lưu...' : editingQuestId ? 'Lưu thay đổi' : 'Tạo quest'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

export default function QuestManagement() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeView = searchParams.get('view') === 'params' ? 'params' : 'management'

  const selectView = (view: 'management' | 'params') => {
    setSearchParams(view === 'params' ? { view: 'params' } : {}, { replace: true })
  }

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Quản lý Chapter và Quest"
        className="inline-flex max-w-full gap-1 rounded-xl border border-white/10 bg-[#090d16]/80 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'management'}
          onClick={() => selectView('management')}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-bold transition-colors sm:px-4 ${
            activeView === 'management'
              ? 'bg-amber-400 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
          }`}
        >
          <ScrollText className="h-3.5 w-3.5" />
          Chapter &amp; Quest
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'params'}
          onClick={() => selectView('params')}
          className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-bold transition-colors sm:px-4 ${
            activeView === 'params'
              ? 'bg-amber-400 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Tham số màn chơi
        </button>
      </div>

      <div role="tabpanel" hidden={activeView !== 'management'}>
        <ChapterQuestManager />
      </div>
      <div role="tabpanel" hidden={activeView !== 'params'}>
        <LevelParameters />
      </div>
    </div>
  )
}
