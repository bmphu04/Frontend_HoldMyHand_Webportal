import axios from 'axios'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, CircleX, Clock3,
  Copy, Filter, Gamepad2, RefreshCw, RotateCcw, Search, Server, ShieldAlert,
  TerminalSquare, UserRound,
} from 'lucide-react'
import { clientLogsApi, type ClientLogFilters, type ClientLogItem, type ClientLogsResponse } from '@/api'
import { MagicCard } from '@/components/ui'
import { openDatePicker } from '@/utils/datePicker'

const PAGE_LIMIT = 100
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i
const LEVELS = [
  { value: '', label: 'Tất cả level' },
  { value: 'Error,Exception', label: 'Error + Exception' },
  { value: 'Log', label: 'Log' },
  { value: 'Warning', label: 'Warning' },
  { value: 'Error', label: 'Error' },
  { value: 'Exception', label: 'Exception' },
  { value: 'Assert', label: 'Assert' },
]
type LogScope = 'all' | 'outside' | 'session'

interface DraftFilters {
  scope: LogScope
  sessionId: string
  level: string
  accountId: string
  username: string
  search: string
  from: string
  to: string
  order: 'asc' | 'desc'
}

const EMPTY_FILTERS: DraftFilters = {
  scope: 'all', sessionId: '', level: '', accountId: '', username: '', search: '',
  from: '', to: '', order: 'desc',
}
const inputClass = 'w-full rounded-xl border border-white/10 bg-[#090d16]/90 px-3 py-2.5 text-xs text-white placeholder:text-slate-600 outline-none transition focus:border-amber-400/50 focus:ring-2 focus:ring-amber-400/10 disabled:cursor-not-allowed disabled:opacity-40'

function initialFilters(params: URLSearchParams): DraftFilters {
  const rawSessionId = params.get('sessionId') ?? ''
  const scope: LogScope = rawSessionId === 'none' ? 'outside' : rawSessionId ? 'session' : 'all'
  const orderParam = params.get('order')
  return {
    scope,
    sessionId: scope === 'session' ? rawSessionId : '',
    level: params.get('level') ?? '',
    accountId: params.get('accountId') ?? '',
    username: params.get('username') ?? '',
    search: params.get('search') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    order: orderParam === 'asc' || orderParam === 'desc' ? orderParam : scope === 'session' ? 'asc' : 'desc',
  }
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    second: '2-digit', timeZone: 'Asia/Ho_Chi_Minh',
  })
}

function levelStyle(level: string): string {
  if (level === 'Exception') return 'border-fuchsia-400/30 bg-fuchsia-500/10 text-fuchsia-300'
  if (level === 'Error') return 'border-rose-400/30 bg-rose-500/10 text-rose-300'
  if (level === 'Warning') return 'border-amber-400/30 bg-amber-500/10 text-amber-300'
  if (level === 'Assert') return 'border-orange-400/30 bg-orange-500/10 text-orange-300'
  return 'border-sky-400/30 bg-sky-500/10 text-sky-300'
}

function requestErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) return 'Không thể tải client logs. Vui lòng thử lại.'
  const serverMessage = typeof error.response?.data?.message === 'string' ? error.response.data.message : undefined
  switch (error.response?.status) {
    case 400: return serverMessage ?? 'Bộ lọc không hợp lệ. Vui lòng kiểm tra ID, level và phân trang.'
    case 401: return 'Phiên đăng nhập đã hết hạn. Hệ thống không thể làm mới access token.'
    case 403: return 'Bạn không có quyền xem client logs. Chức năng này chỉ dành cho Admin hoặc Moderator.'
    case 404: return serverMessage ?? 'Không tìm thấy trận đấu tương ứng với Session ID.'
    default: return serverMessage ?? 'Không thể tải client logs. Vui lòng thử lại.'
  }
}

function Overview({ result, sessionView }: { result: ClientLogsResponse | null; sessionView: boolean }) {
  const levels = ['Log', 'Warning', 'Error', 'Exception', 'Assert'] as const
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MagicCard interactive={false} className="!rounded-xl !p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Tổng kết quả</p>
          <p className="mt-1 text-2xl font-black text-white">{(result?.total ?? 0).toLocaleString('vi-VN')}</p>
        </MagicCard>
        <MagicCard interactive={false} className="!rounded-xl !p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Thời gian lưu</p>
          <p className="mt-1 text-2xl font-black text-amber-300">{result?.retentionDays ?? 7} ngày</p>
        </MagicCard>
        {sessionView && result?.session && <>
          <MagicCard interactive={false} className="!rounded-xl !p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Lobby / trạng thái</p>
            <p className="mt-1 font-mono text-sm font-black text-white">{result.session.lobbyCode} · {result.session.status}</p>
          </MagicCard>
          <MagicCard interactive={false} className="!rounded-xl !p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Người chơi</p>
            <p className="mt-1 text-2xl font-black text-white">{result.session.players.length}/2</p>
          </MagicCard>
        </>}
      </div>
      {sessionView && <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {levels.map((level) => <MagicCard key={level} interactive={false} className="!rounded-xl !p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{level}</p>
          <p className="mt-1 text-xl font-black text-white">{(result?.levelCounts[level] ?? 0).toLocaleString('vi-VN')}</p>
        </MagicCard>)}
      </div>}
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
  const isSessionView = filters.scope === 'session'

  const syncUrl = useCallback((next: DraftFilters, nextPage: number) => {
    const params = new URLSearchParams()
    if (next.scope === 'outside') params.set('sessionId', 'none')
    if (next.scope === 'session' && next.sessionId) params.set('sessionId', next.sessionId)
    if (next.level) params.set('level', next.level)
    if (next.accountId) params.set('accountId', next.accountId)
    if (next.scope !== 'session' && next.username) params.set('username', next.username)
    if (next.search) params.set('search', next.search)
    if (next.scope !== 'session' && next.from) params.set('from', next.from)
    if (next.scope !== 'session' && next.to) params.set('to', next.to)
    params.set('order', next.order)
    if (nextPage > 1) params.set('page', String(nextPage))
    setSearchParams(params, { replace: true })
  }, [setSearchParams])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const common: ClientLogFilters = {
        level: filters.level || undefined,
        accountId: filters.accountId.trim() || undefined,
        search: filters.search.trim() || undefined,
        order: filters.order,
        page,
        limit: PAGE_LIMIT,
      }
      const data = isSessionView
        ? await clientLogsApi.getBySession(filters.sessionId.trim(), common)
        : await clientLogsApi.getAll({
            ...common,
            username: filters.username.trim() || undefined,
            sessionId: filters.scope === 'outside' ? 'none' : undefined,
            from: filters.from || undefined,
            to: filters.to || undefined,
          })
      setResult(data)
    } catch (requestError: unknown) {
      setResult(null)
      setError(requestErrorMessage(requestError))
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
    const accountId = draft.accountId.trim()
    const sessionId = draft.sessionId.trim()
    if (accountId && !OBJECT_ID_PATTERN.test(accountId)) return setError('Account ID phải là MongoDB ObjectId gồm 24 ký tự hexadecimal.')
    if (draft.scope === 'session' && !OBJECT_ID_PATTERN.test(sessionId)) return setError('Session ID phải là MongoDB ObjectId gồm 24 ký tự hexadecimal.')
    if (draft.search.trim().length > 100) return setError('Nội dung tìm kiếm không được vượt quá 100 ký tự.')
    if (draft.scope !== 'session' && draft.from && draft.to && draft.from > draft.to) return setError('Thời gian bắt đầu không được sau thời gian kết thúc.')
    setError('')
    setExpanded(null)
    setPage(1)
    setFilters({ ...draft, accountId, sessionId })
  }

  const changeScope = (scope: LogScope) => setDraft((current) => ({ ...current, scope, order: scope === 'session' ? 'asc' : 'desc' }))
  const resetFilters = () => { setDraft(EMPTY_FILTERS); setFilters(EMPTY_FILTERS); setExpanded(null); setError(''); setPage(1) }
  const copyText = async (value?: string | null) => { if (value) await navigator.clipboard.writeText(value) }
  const items = result?.items ?? []
  const totalPages = Math.max(1, result?.totalPages ?? 1)

  return <div className="space-y-6">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400/70"><TerminalSquare className="h-3.5 w-3.5" /> Moderator / Observability</div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Client Logs</h1>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">Tra cứu log toàn hệ thống hoặc xem diễn biến Dad và Child trong một trận đấu.</p>
      </div>
      <button type="button" onClick={() => void loadData()} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/15 disabled:opacity-50">
        <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
      </button>
    </div>

    <Overview result={result} sessionView={isSessionView} />

    {isSessionView && result?.session && <MagicCard interactive={false} className="!rounded-xl !p-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs">
        <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Bắt đầu</p><p className="mt-1 text-slate-200">{formatDateTime(result.session.startedAt)}</p></div>
        <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Kết thúc</p><p className="mt-1 text-slate-200">{formatDateTime(result.session.endedAt)}</p></div>
        {result.session.players.map((player) => <div key={`${player.accountId}-${player.sessionRole}`}><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{player.sessionRole}</p><p className="mt-1 font-semibold text-slate-200">{player.displayName}</p></div>)}
      </div>
    </MagicCard>}

    <MagicCard interactive={false} className="overflow-hidden !p-0">
      <form onSubmit={applyFilters}>
        <div className="flex items-center gap-2 border-b border-white/[0.07] px-5 py-4">
          <Filter className="h-4 w-4 text-amber-400" /><h2 className="text-sm font-bold text-white">Bộ lọc log</h2>
          <span className="ml-auto rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-slate-400">{draft.scope === 'session' ? 'Theo trận' : draft.scope === 'outside' ? 'Ngoài trận' : 'Toàn hệ thống'}</span>
        </div>
        <div className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1.5"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Phạm vi</span><select className={inputClass} value={draft.scope} onChange={(e) => changeScope(e.target.value as LogScope)}><option value="all">Toàn hệ thống</option><option value="outside">Chỉ log ngoài trận</option><option value="session">Một trận cụ thể</option></select></label>
          <label className="space-y-1.5 xl:col-span-2"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Session ID</span><div className="relative"><Gamepad2 className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" /><input className={`${inputClass} pl-9 font-mono`} disabled={draft.scope !== 'session'} value={draft.sessionId} onChange={(e) => setDraft({ ...draft, sessionId: e.target.value })} placeholder="MongoDB ObjectId của trận" /></div></label>
          <label className="space-y-1.5"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Level</span><select className={inputClass} value={draft.level} onChange={(e) => setDraft({ ...draft, level: e.target.value })}>{LEVELS.map((level) => <option key={level.value || 'all'} value={level.value}>{level.label}</option>)}</select></label>
          <label className="space-y-1.5"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Account ID</span><div className="relative"><UserRound className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" /><input className={`${inputClass} pl-9 font-mono`} value={draft.accountId} onChange={(e) => setDraft({ ...draft, accountId: e.target.value })} placeholder="24 ký tự hexadecimal" /></div></label>
          <label className="space-y-1.5"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Username chính xác</span><input className={inputClass} disabled={draft.scope === 'session'} value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} placeholder="Ví dụ: player1" /></label>
          <label className="space-y-1.5"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Tìm trong message</span><div className="relative"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" /><input maxLength={100} className={`${inputClass} pl-9`} value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} placeholder="Tối đa 100 ký tự" /></div></label>
          <label className="space-y-1.5"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Thứ tự</span><button type="button" onClick={() => setDraft({ ...draft, order: draft.order === 'asc' ? 'desc' : 'asc' })} className={`${inputClass} flex items-center justify-between text-left`}>{draft.order === 'asc' ? 'Cũ nhất trước' : 'Mới nhất trước'}{draft.order === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}</button></label>
          <label className="space-y-1.5"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Từ ngày</span><input type="date" onClick={(e) => openDatePicker(e.currentTarget)} disabled={draft.scope === 'session'} className={inputClass} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
          <label className="space-y-1.5"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Đến ngày</span><input type="date" onClick={(e) => openDatePicker(e.currentTarget)} disabled={draft.scope === 'session'} className={inputClass} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
        </div>
        <div className="flex flex-col gap-2 border-t border-white/[0.07] bg-white/[0.015] px-5 py-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={resetFilters} className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-slate-400 transition hover:bg-white/5 hover:text-white"><RotateCcw className="h-3.5 w-3.5" /> Đặt lại</button>
          <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-5 py-2 text-xs font-extrabold text-amber-950 shadow-[0_0_20px_rgba(251,191,36,0.2)] transition hover:brightness-110"><Search className="h-3.5 w-3.5" /> Áp dụng bộ lọc</button>
        </div>
      </form>
    </MagicCard>

    {error && <div className="flex items-start gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">{error.includes('quyền') ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <CircleX className="mt-0.5 h-4 w-4 shrink-0" />}{error}</div>}

    <MagicCard interactive={false} className="overflow-hidden !p-0">
      <div className="flex flex-col gap-2 border-b border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-bold text-white">Dòng thời gian</h2><p className="mt-0.5 text-[11px] text-slate-500">{isSessionView ? 'Dad và Child được sắp theo diễn biến của trận.' : 'Log toàn hệ thống, bao gồm trong trận và ngoài trận.'}</p></div><span className="font-mono text-[11px] text-slate-400">{(result?.total ?? 0).toLocaleString('vi-VN')} kết quả</span></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-xs">
        <thead className="border-b border-white/[0.07] bg-white/[0.02] text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500"><tr><th className="px-5 py-3">Logged at</th><th className="px-4 py-3">Level</th><th className="px-4 py-3">Người chơi</th><th className="px-4 py-3">Scene / Client</th><th className="px-4 py-3">Message</th><th className="w-10 px-3 py-3" /></tr></thead>
        <tbody className="divide-y divide-white/[0.05]">
          {loading ? <tr><td colSpan={6} className="px-5 py-16 text-center text-slate-500"><RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-amber-400" />Đang tải logs...</td></tr>
          : items.length === 0 ? <tr><td colSpan={6} className="px-5 py-16 text-center text-slate-500"><TerminalSquare className="mx-auto mb-2 h-6 w-6 text-slate-600" />Không có log phù hợp bộ lọc.</td></tr>
          : items.map((log: ClientLogItem, index) => {
            const rowKey = log.id || `${log.loggedAt}-${index}`
            const isExpanded = expanded === rowKey
            const playerName = log.player?.displayName || log.player?.username || 'Không rõ'
            const role = log.player?.sessionRole
            return <tr key={rowKey} className="group align-top transition hover:bg-white/[0.025]">
              <td className="whitespace-nowrap px-5 py-4 font-mono text-[11px] text-slate-400"><Clock3 className="mr-1.5 inline h-3 w-3 text-slate-600" />{formatDateTime(log.loggedAt)}</td>
              <td className="px-4 py-4"><span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-extrabold ${levelStyle(log.level)}`}>{log.level}</span></td>
              <td className="px-4 py-4"><div className="flex items-center gap-2"><span className={`flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-black ${role === 'Dad' ? 'bg-sky-500/10 text-sky-300' : role === 'Child' ? 'bg-fuchsia-500/10 text-fuchsia-300' : 'bg-slate-500/10 text-slate-300'}`}>{role?.charAt(0) ?? '?'}</span><div><p className="font-bold text-slate-200">{playerName} <span className="font-normal text-slate-500">· {role ?? log.player?.accountRole ?? '—'}</span></p><p className="mt-0.5 max-w-[190px] truncate font-mono text-[10px] text-slate-600" title={log.player?.accountId}>{log.player?.username ?? log.player?.accountId ?? '—'}</p></div></div></td>
              <td className="px-4 py-4"><p className="font-semibold text-slate-300">{log.scene ?? '—'}</p><p className="mt-1 flex items-center gap-1 text-[10px] text-slate-600"><Server className="h-3 w-3" />{log.platform ?? 'Không rõ'}{log.appVersion ? ` · v${log.appVersion}` : ''}</p></td>
              <td className="max-w-[430px] px-4 py-4"><p className={`${isExpanded ? 'whitespace-pre-wrap break-words' : 'line-clamp-2'} font-mono text-[11px] leading-5 text-slate-300`}>{log.message || 'Không có nội dung'}</p>{isExpanded && <div className="mt-3 space-y-2">{log.stackTrace && <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-rose-500/10 bg-black/30 p-3 text-[10px] leading-5 text-rose-200/80">{log.stackTrace}</pre>}<p className="text-[10px] text-slate-500">Server nhận: {formatDateTime(log.receivedAt)}</p>{log.sessionId && <button type="button" onClick={() => void copyText(log.sessionId)} className="inline-flex items-center gap-1.5 font-mono text-[10px] text-amber-300/80 hover:text-amber-200"><Copy className="h-3 w-3" />session: {log.sessionId}</button>}</div>}</td>
              <td className="px-3 py-4"><button type="button" onClick={() => setExpanded(isExpanded ? null : rowKey)} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-white" aria-label="Xem chi tiết"><ChevronDown className={`h-4 w-4 transition ${isExpanded ? 'rotate-180' : ''}`} /></button></td>
            </tr>
          })}
        </tbody>
      </table></div>
      <div className="flex flex-col gap-3 border-t border-white/[0.07] px-5 py-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <p>Trang <span className="font-bold text-slate-300">{result?.page ?? page}</span> / {totalPages} · tối đa {PAGE_LIMIT} dòng/trang</p>
        <div className="flex items-center gap-2"><button type="button" onClick={() => setPage((v) => Math.max(1, v - 1))} disabled={page <= 1 || loading} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-slate-300 disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /> Trước</button><button type="button" onClick={() => setPage((v) => Math.min(totalPages, v + 1))} disabled={page >= totalPages || loading} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-slate-300 disabled:opacity-30">Sau <ChevronRight className="h-3.5 w-3.5" /></button></div>
      </div>
    </MagicCard>
  </div>
}
