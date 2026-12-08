import { FormEvent, useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleX,
  Clock3,
  Copy,
  Filter,
  Gamepad2,
  Info,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  TerminalSquare,
  UserRound,
} from 'lucide-react'
import { clientLogsApi, type ClientLogFilters, type ClientLogItem, type ClientLogsResponse } from '@/api'
import { MagicCard } from '@/components/ui'

const PAGE_LIMIT = 50
const LEVELS = [
  { value: '', label: 'Tất cả level' },
  { value: 'Error,Exception', label: 'Error + Exception' },
  { value: 'Error', label: 'Error' },
  { value: 'Exception', label: 'Exception' },
  { value: 'Warning', label: 'Warning' },
  { value: 'Info', label: 'Info' },
  { value: 'Debug', label: 'Debug' },
]

interface DraftFilters {
  sessionId: string
  level: string
  accountId: string
  search: string
  from: string
  to: string
  order: 'asc' | 'desc'
}

const EMPTY_FILTERS: DraftFilters = {
  sessionId: '',
  level: '',
  accountId: '',
  search: '',
  from: '',
  to: '',
  order: 'asc',
}

const inputClass =
  'w-full rounded-xl border border-white/10 bg-[#090d16]/90 px-3 py-2.5 text-xs text-white placeholder:text-slate-600 outline-none transition focus:border-amber-400/50 focus:ring-2 focus:ring-amber-400/10'

function initialFilters(params: URLSearchParams): DraftFilters {
  const order = params.get('order') === 'desc' ? 'desc' : 'asc'
  return {
    sessionId: params.get('sessionId') ?? '',
    level: params.get('level') ?? '',
    accountId: params.get('accountId') ?? '',
    search: params.get('search') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    order,
  }
}

function formatDateTime(value?: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function logTime(log: ClientLogItem): string | undefined {
  return log.timestamp ?? log.createdAt
}

function levelStyle(level?: string): string {
  const key = level?.toLowerCase()
  if (key === 'exception') return 'border-fuchsia-400/30 bg-fuchsia-500/10 text-fuchsia-300'
  if (key === 'error') return 'border-rose-400/30 bg-rose-500/10 text-rose-300'
  if (key === 'warning' || key === 'warn') return 'border-amber-400/30 bg-amber-500/10 text-amber-300'
  if (key === 'info') return 'border-sky-400/30 bg-sky-500/10 text-sky-300'
  return 'border-slate-600 bg-slate-800/60 text-slate-300'
}

function displayPlayer(log: ClientLogItem) {
  return {
    accountId: log.accountId ?? log.player?.accountId ?? '—',
    username: log.username ?? log.player?.username ?? 'Không rõ',
    role: log.role ?? log.player?.role ?? '—',
  }
}

function messageOf(log: ClientLogItem): string {
  return log.message ?? log.exception ?? 'Không có nội dung'
}

function LevelSummary({ counts, total }: { counts: Record<string, number>; total: number }) {
  const cards = [
    { key: 'Error', icon: CircleX, color: 'text-rose-400', bg: 'bg-rose-500/10' },
    { key: 'Exception', icon: CircleAlert, color: 'text-fuchsia-400', bg: 'bg-fuchsia-500/10' },
    { key: 'Warning', icon: AlertCircle, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { key: 'Info', icon: Info, color: 'text-sky-400', bg: 'bg-sky-500/10' },
  ]

  const getCount = (key: string) => {
    const match = Object.entries(counts).find(([name]) => name.toLowerCase() === key.toLowerCase())
    return match?.[1] ?? 0
  }

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <MagicCard interactive={false} className="!rounded-xl !p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Tổng log</p>
        <p className="mt-1 text-2xl font-black text-white">{total.toLocaleString('vi-VN')}</p>
      </MagicCard>
      {cards.map(({ key, icon: Icon, color, bg }) => (
        <MagicCard key={key} interactive={false} className="!rounded-xl !p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">{key}</p>
            <span className={`rounded-lg p-1.5 ${bg}`}><Icon className={`h-3.5 w-3.5 ${color}`} /></span>
          </div>
          <p className={`mt-1 text-2xl font-black ${color}`}>{getCount(key).toLocaleString('vi-VN')}</p>
        </MagicCard>
      ))}
    </div>
  )
}

export default function ClientLogs() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [initial] = useState(() => initialFilters(searchParams))
  const [draft, setDraft] = useState<DraftFilters>(initial)
  const [filters, setFilters] = useState<DraftFilters>(initial)
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get('page')) || 1))
  const [result, setResult] = useState<ClientLogsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)

  const isSessionView = Boolean(filters.sessionId && filters.sessionId !== 'none')

  const syncUrl = useCallback((next: DraftFilters, nextPage: number) => {
    const params = new URLSearchParams()
    Object.entries(next).forEach(([key, value]) => {
      if (value && !(key === 'order' && value === 'asc')) params.set(key, value)
    })
    if (nextPage > 1) params.set('page', String(nextPage))
    setSearchParams(params, { replace: true })
  }, [setSearchParams])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const common: ClientLogFilters = {
        level: filters.level,
        accountId: filters.accountId.trim(),
        search: filters.search.trim(),
        order: filters.order,
        page,
        limit: PAGE_LIMIT,
      }
      const data = isSessionView
        ? await clientLogsApi.getBySession(filters.sessionId.trim(), common)
        : await clientLogsApi.getAll({
            ...common,
            sessionId: filters.sessionId === 'none' ? 'none' : undefined,
            from: filters.from,
            to: filters.to,
          })
      setResult(data)
    } catch (err: unknown) {
      const responseError = err as { response?: { data?: { message?: unknown } } }
      const message = responseError.response?.data?.message
      setError(typeof message === 'string' ? message : 'Không thể tải client logs. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }, [filters, isSessionView, page])

  useEffect(() => {
    void loadData()
    syncUrl(filters, page)
  }, [loadData, filters, page, syncUrl])

  const applyFilters = (event: FormEvent) => {
    event.preventDefault()
    if (draft.from && draft.to && draft.from > draft.to) {
      setError('Thời gian bắt đầu không được sau thời gian kết thúc.')
      return
    }
    setExpanded(null)
    setPage(1)
    setFilters({ ...draft })
  }

  const resetFilters = () => {
    setDraft(EMPTY_FILTERS)
    setFilters(EMPTY_FILTERS)
    setExpanded(null)
    setPage(1)
  }

  const copySessionId = async (sessionId?: string | null) => {
    if (!sessionId) return
    await navigator.clipboard.writeText(sessionId)
  }

  const items = result?.items ?? []
  const totalPages = Math.max(1, result?.totalPages ?? 1)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400/70">
            <TerminalSquare className="h-3.5 w-3.5" /> Moderator / Observability
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Client Logs</h1>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">
            Theo dõi lỗi của Dad và Child theo thời gian. Log được hệ thống tự động xóa sau thời hạn lưu trữ.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/15 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </div>

      <LevelSummary counts={result?.levelCounts ?? {}} total={result?.total ?? 0} />

      <MagicCard interactive={false} className="!p-0 overflow-hidden">
        <form onSubmit={applyFilters}>
          <div className="flex items-center gap-2 border-b border-white/[0.07] px-5 py-4">
            <Filter className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white">Bộ lọc log</h2>
            <span className="ml-auto rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-slate-400">
              {isSessionView ? 'Theo trận' : filters.sessionId === 'none' ? 'Ngoài trận' : 'Mọi trận'}
            </span>
          </div>

          <div className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-4">
            <label className="space-y-1.5 xl:col-span-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Session ID</span>
              <div className="relative">
                <Gamepad2 className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  className={`${inputClass} pl-9 font-mono`}
                  value={draft.sessionId}
                  onChange={(event) => setDraft({ ...draft, sessionId: event.target.value })}
                  placeholder="Để trống: mọi trận · nhập none: ngoài trận"
                />
              </div>
            </label>
            <label className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Level</span>
              <select className={inputClass} value={draft.level} onChange={(event) => setDraft({ ...draft, level: event.target.value })}>
                {LEVELS.map((level) => <option key={level.value || 'all'} value={level.value}>{level.label}</option>)}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Thứ tự</span>
              <button
                type="button"
                onClick={() => setDraft({ ...draft, order: draft.order === 'asc' ? 'desc' : 'asc' })}
                className={`${inputClass} flex items-center justify-between text-left`}
              >
                {draft.order === 'asc' ? 'Cũ nhất trước' : 'Mới nhất trước'}
                {draft.order === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
              </button>
            </label>
            <label className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Account ID</span>
              <div className="relative">
                <UserRound className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input className={`${inputClass} pl-9`} value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value })} placeholder="ID người chơi" />
              </div>
            </label>
            <label className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Tìm nội dung</span>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input className={`${inputClass} pl-9`} value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} placeholder="Message, scene, platform..." />
              </div>
            </label>
            <label className={`space-y-1.5 ${draft.sessionId && draft.sessionId !== 'none' ? 'opacity-40' : ''}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Từ thời gian</span>
              <input type="datetime-local" disabled={Boolean(draft.sessionId && draft.sessionId !== 'none')} className={inputClass} value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
            </label>
            <label className={`space-y-1.5 ${draft.sessionId && draft.sessionId !== 'none' ? 'opacity-40' : ''}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Đến thời gian</span>
              <input type="datetime-local" disabled={Boolean(draft.sessionId && draft.sessionId !== 'none')} className={inputClass} value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
            </label>
          </div>

          <div className="flex flex-col gap-2 border-t border-white/[0.07] bg-white/[0.015] px-5 py-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={resetFilters} className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-slate-400 transition hover:bg-white/5 hover:text-white">
              <RotateCcw className="h-3.5 w-3.5" /> Đặt lại
            </button>
            <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-5 py-2 text-xs font-extrabold text-amber-950 shadow-[0_0_20px_rgba(251,191,36,0.2)] transition hover:brightness-110">
              <Search className="h-3.5 w-3.5" /> Áp dụng bộ lọc
            </button>
          </div>
        </form>
      </MagicCard>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <CircleX className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <MagicCard interactive={false} className="!p-0 overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-white">Dòng thời gian</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">Dad và Child được xếp xen kẽ theo thời gian từ server</p>
          </div>
          <span className="font-mono text-[11px] text-slate-400">{(result?.total ?? 0).toLocaleString('vi-VN')} kết quả</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-xs">
            <thead className="border-b border-white/[0.07] bg-white/[0.02] text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <th className="px-5 py-3">Thời gian</th>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Người chơi</th>
                <th className="px-4 py-3">Scene / Platform</th>
                <th className="px-4 py-3">Nội dung</th>
                <th className="w-10 px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-16 text-center text-slate-500"><RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-amber-400" />Đang tải logs...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-16 text-center text-slate-500"><TerminalSquare className="mx-auto mb-2 h-6 w-6 text-slate-600" />Không có log phù hợp bộ lọc.</td></tr>
              ) : items.map((log, index) => {
                const player = displayPlayer(log)
                const rowKey = log.id ?? log._id ?? `${logTime(log)}-${index}`
                const isExpanded = expanded === rowKey
                const hasDetail = Boolean(log.stackTrace || log.sessionId)
                return (
                  <tr key={rowKey} className="group align-top transition hover:bg-white/[0.025]">
                    <td className="whitespace-nowrap px-5 py-4 font-mono text-[11px] text-slate-400"><Clock3 className="mr-1.5 inline h-3 w-3 text-slate-600" />{formatDateTime(logTime(log))}</td>
                    <td className="px-4 py-4"><span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-extrabold ${levelStyle(log.level)}`}>{log.level ?? 'Unknown'}</span></td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <span className={`flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-black ${player.role.toLowerCase() === 'dad' ? 'bg-sky-500/10 text-sky-300' : 'bg-fuchsia-500/10 text-fuchsia-300'}`}>{player.role === '—' ? '?' : player.role.charAt(0)}</span>
                        <div><p className="font-bold text-slate-200">{player.username} <span className="font-normal text-slate-500">· {player.role}</span></p><p className="mt-0.5 max-w-[180px] truncate font-mono text-[10px] text-slate-600" title={player.accountId}>{player.accountId}</p></div>
                      </div>
                    </td>
                    <td className="px-4 py-4"><p className="font-semibold text-slate-300">{log.scene ?? '—'}</p><p className="mt-1 flex items-center gap-1 text-[10px] text-slate-600"><Server className="h-3 w-3" />{log.platform ?? 'Không rõ'}</p></td>
                    <td className="max-w-[420px] px-4 py-4">
                      <p className={`${isExpanded ? 'whitespace-pre-wrap break-words' : 'line-clamp-2'} font-mono text-[11px] leading-5 text-slate-300`}>{messageOf(log)}</p>
                      {isExpanded && (
                        <div className="mt-3 space-y-2">
                          {log.stackTrace && <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-rose-500/10 bg-black/30 p-3 text-[10px] leading-5 text-rose-200/80">{log.stackTrace}</pre>}
                          {log.sessionId && <button type="button" onClick={() => void copySessionId(log.sessionId)} className="inline-flex items-center gap-1.5 font-mono text-[10px] text-amber-300/80 hover:text-amber-200" title="Sao chép Session ID"><Copy className="h-3 w-3" />session: {log.sessionId}</button>}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-4">{hasDetail && <button type="button" onClick={() => setExpanded(isExpanded ? null : rowKey)} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-white" aria-label="Xem chi tiết"><ChevronDown className={`h-4 w-4 transition ${isExpanded ? 'rotate-180' : ''}`} /></button>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/[0.07] px-5 py-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>Trang <span className="font-bold text-slate-300">{page}</span> / {totalPages} · tối đa {PAGE_LIMIT} dòng/trang</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-slate-300 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /> Trước</button>
            <button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={page >= totalPages || loading} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-slate-300 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-30">Sau <ChevronRight className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </MagicCard>
    </div>
  )
}
