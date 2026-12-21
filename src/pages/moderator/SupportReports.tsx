import axios from 'axios'
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Gamepad2,
  Loader2,
  MessageSquareWarning,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldAlert,
  UserRound,
  WifiOff,
  X,
} from 'lucide-react'
import {
  clientLogsApi,
  type ClientLogItem,
  type ClientLogsResponse,
} from '@/api'
import { MagicCard } from '@/components/ui'
import { openDatePicker } from '@/utils/datePicker'

const PAGE_LIMIT = 20
const DETAIL_LIMIT = 100
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i
const inputClass =
  'h-9 w-full rounded-lg border border-white/10 bg-[#090d16]/90 px-3 text-[11px] text-white placeholder:text-slate-600 outline-none transition focus:border-amber-400/50 focus:ring-2 focus:ring-amber-400/10'

interface ReportFilters {
  username: string
  accountId: string
  sessionId: string
  from: string
  to: string
}

interface ParsedReport {
  user?: string
  room?: string
  session?: string
  scene?: string
  state?: string
  ownNetDown?: string
  description?: string
  [key: string]: string | undefined
}

interface DetailState {
  report: ClientLogItem
  parsed: ParsedReport
  result: ClientLogsResponse | null
  loading: boolean
  error: string
  localFallback: boolean
  levelFilter: string
  levelCounts: Record<string, number>
}

const EMPTY_FILTERS: ReportFilters = {
  username: '',
  accountId: '',
  sessionId: '',
  from: '',
  to: '',
}

function parseReportMessage(message: string): ParsedReport {
  const parsed: ParsedReport = {}
  message
    .replace(/^\s*\[MOD_SUPPORT_REPORT\]\s*/i, '')
    .split('|')
    .map((part) => part.trim())
    .forEach((part) => {
      const separator = part.indexOf('=')
      if (separator < 1) return
      const key = part.slice(0, separator).trim()
      const value = part.slice(separator + 1).trim()
      if (key) parsed[key] = value
    })
  return parsed
}

function reportDescription(parsed: ParsedReport): string {
  return parsed.description?.trim() || '(không có mô tả)'
}

function formatDateTime(value?: string | null): string {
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
    timeZone: 'Asia/Ho_Chi_Minh',
  })
}

function deliveryDelay(log: ClientLogItem): number | null {
  const logged = new Date(log.loggedAt).getTime()
  const received = new Date(log.receivedAt).getTime()
  if (!Number.isFinite(logged) || !Number.isFinite(received)) return null
  return Math.max(0, Math.round((received - logged) / 1000))
}

function formatDelay(seconds: number | null): string {
  if (seconds === null) return '—'
  if (seconds < 60) return `${seconds} giây`
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút`
  return `${Math.floor(seconds / 3600)} giờ ${Math.floor((seconds % 3600) / 60)} phút`
}

function aroundTime(value: string, minutes: number): { from: string; to: string } {
  const timestamp = new Date(value).getTime()
  const safeTimestamp = Number.isFinite(timestamp) ? timestamp : Date.now()
  return {
    from: new Date(safeTimestamp - minutes * 60_000).toISOString(),
    to: new Date(safeTimestamp + minutes * 60_000).toISOString(),
  }
}

function requestErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) return 'Không thể tải báo cáo sự cố. Vui lòng thử lại.'
  const message = typeof error.response?.data?.message === 'string' ? error.response.data.message : undefined
  if (error.response?.status === 400) return message ?? 'Session ID hoặc bộ lọc không hợp lệ.'
  if (error.response?.status === 403) return 'Tài khoản không có quyền xem báo cáo sự cố.'
  if (error.response?.status === 404) return message ?? 'Không tìm thấy phiên chơi của báo cáo này.'
  return message ?? 'Không thể tải báo cáo sự cố. Vui lòng thử lại.'
}

function levelClass(level: string): string {
  if (level === 'Exception') return 'border-fuchsia-400/30 bg-fuchsia-400/10 text-fuchsia-300'
  if (level === 'Error') return 'border-rose-400/30 bg-rose-400/10 text-rose-300'
  if (level === 'Warning') return 'border-amber-400/30 bg-amber-400/10 text-amber-300'
  return 'border-sky-400/30 bg-sky-400/10 text-sky-300'
}

export default function SupportReports() {
  const [draft, setDraft] = useState<ReportFilters>(EMPTY_FILTERS)
  const [filters, setFilters] = useState<ReportFilters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<ClientLogsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<DetailState | null>(null)

  const loadReports = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await clientLogsApi.getAll({
        search: 'MOD_SUPPORT_REPORT',
        level: 'Error',
        order: 'desc',
        page,
        limit: PAGE_LIMIT,
        username: filters.username.trim() || undefined,
        accountId: filters.accountId.trim() || undefined,
        sessionId: filters.sessionId.trim() || undefined,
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
  }, [filters, page])

  useEffect(() => {
    void loadReports()
  }, [loadReports])

  const loadDetailLogs = async (detailState: DetailState, levelFilter = '') => {
    const { report, parsed, localFallback } = detailState
    const candidateSession = report.sessionId || parsed.session || ''
    const fallbackUsername = report.player?.username || parsed.user || ''
    setDetail((current) => current ? {
      ...current,
      loading: true,
      error: '',
      levelFilter,
    } : current)

    if (localFallback && !fallbackUsername) {
      setDetail((current) => current ? {
        ...current,
        loading: false,
        error: 'Báo cáo ngoài phiên không có username để tìm log trong khoảng thời gian lân cận.',
      } : current)
      return
    }

    try {
      const data = localFallback
        ? await clientLogsApi.getAll({
            username: fallbackUsername,
            ...aroundTime(report.loggedAt, 10),
            level: levelFilter || undefined,
            order: 'asc',
            page: 1,
            limit: DETAIL_LIMIT,
          })
        : await clientLogsApi.getBySession(candidateSession, {
            level: levelFilter || undefined,
            order: 'asc',
            page: 1,
            limit: DETAIL_LIMIT,
          })
      setDetail((current) => current ? {
        ...current,
        result: data,
        loading: false,
        levelCounts: Object.keys(current.levelCounts).length > 0
          ? current.levelCounts
          : data.levelCounts,
      } : current)
    } catch (requestError: unknown) {
      setDetail((current) => current ? {
        ...current,
        loading: false,
        error: requestErrorMessage(requestError),
      } : current)
    }
  }

  const openReport = (report: ClientLogItem) => {
    const parsed = parseReportMessage(report.message)
    const candidateSession = report.sessionId || parsed.session || ''
    const localFallback = !OBJECT_ID_PATTERN.test(candidateSession)
    const initialDetail: DetailState = {
      report,
      parsed,
      result: null,
      loading: true,
      error: '',
      localFallback,
      levelFilter: '',
      levelCounts: {},
    }
    setDetail(initialDetail)
    void loadDetailLogs(initialDetail)
  }

  const applyFilters = (event: FormEvent) => {
    event.preventDefault()
    if (draft.accountId && !OBJECT_ID_PATTERN.test(draft.accountId.trim())) {
      setError('Account ID phải là ObjectId gồm 24 ký tự hexadecimal.')
      return
    }
    if (draft.sessionId && draft.sessionId !== 'none' && !OBJECT_ID_PATTERN.test(draft.sessionId.trim())) {
      setError('Session ID phải là ObjectId hợp lệ hoặc giá trị none.')
      return
    }
    if (draft.from && draft.to && draft.from > draft.to) {
      setError('Ngày bắt đầu không được sau ngày kết thúc.')
      return
    }
    setError('')
    setPage(1)
    setFilters({ ...draft })
  }

  const resetFilters = () => {
    setDraft(EMPTY_FILTERS)
    setFilters(EMPTY_FILTERS)
    setPage(1)
    setError('')
  }

  const reports = useMemo(() => result?.items ?? [], [result?.items])
  const totalPages = Math.max(1, result?.totalPages ?? 1)
  const activeFilterCount = Object.values(filters).filter((value) => value.trim()).length
  const reportSummary = useMemo(() => {
    let local = 0
    let networkDown = 0
    let delayed = 0
    reports.forEach((report) => {
      const parsed = parseReportMessage(report.message)
      if ((parsed.session || '').toLowerCase() === 'local' || !report.sessionId) local += 1
      if ((parsed.ownNetDown || '').toLowerCase() === 'true') networkDown += 1
      if ((deliveryDelay(report) ?? 0) >= 60) delayed += 1
    })
    return { local, networkDown, delayed }
  }, [reports])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400/70">
            <MessageSquareWarning className="h-3.5 w-3.5" /> Moderator / Player feedback
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Báo cáo sự cố</h1>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">
            Tiếp nhận lỗi từ người chơi và đối chiếu toàn bộ diễn biến log của Dad và Child trong trận.
          </p>
        </div>
        <button type="button" onClick={() => void loadReports()} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/15 disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MagicCard interactive={false} className="!rounded-xl !p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Tổng báo cáo</p><p className="mt-1 text-2xl font-black text-white">{(result?.total ?? 0).toLocaleString('vi-VN')}</p></MagicCard>
        <MagicCard interactive={false} className="!rounded-xl !p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Mất mạng phía người chơi</p><p className="mt-1 text-2xl font-black text-rose-300">{reportSummary.networkDown}</p><p className="mt-1 text-[10px] text-slate-600">Trong trang hiện tại</p></MagicCard>
        <MagicCard interactive={false} className="!rounded-xl !p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Ngoài phiên chơi</p><p className="mt-1 text-2xl font-black text-amber-300">{reportSummary.local}</p><p className="mt-1 text-[10px] text-slate-600">session=local</p></MagicCard>
        <MagicCard interactive={false} className="!rounded-xl !p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Đồng bộ trễ</p><p className="mt-1 text-2xl font-black text-sky-300">{reportSummary.delayed}</p><p className="mt-1 text-[10px] text-slate-600">Server nhận trễ từ 1 phút</p></MagicCard>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-400/15 bg-amber-400/[0.06] px-4 py-3 text-[11px] leading-5 text-amber-100/80">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <p>Báo cáo được lưu như client log trong <strong>{result?.retentionDays ?? 7} ngày</strong>, chưa có trạng thái mở/đã xử lý. Báo cáo mất mạng có thể được gửi muộn sau khi người chơi kết nối lại.</p>
      </div>

      <MagicCard interactive={false} className="overflow-hidden !p-0">
        <form onSubmit={applyFilters} className="p-4">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/20 bg-amber-400/10 text-amber-300">
                <Search className="h-3.5 w-3.5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-white">Lọc báo cáo</h2>
                  {activeFilterCount > 0 && (
                    <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[9px] font-bold text-amber-300">
                      {activeFilterCount} đang dùng
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[10px] text-slate-500">Thu hẹp kết quả theo người chơi, phiên hoặc thời gian.</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={resetFilters} disabled={activeFilterCount === 0 && Object.values(draft).every((value) => !value.trim())} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-bold text-slate-400 transition hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-30">
                <RotateCcw className="h-3.5 w-3.5" /> Đặt lại
              </button>
              <button type="submit" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-500 px-4 text-[11px] font-extrabold text-amber-950 shadow-[0_0_16px_rgba(251,191,36,0.14)] transition hover:brightness-110">
                <Search className="h-3.5 w-3.5" /> Áp dụng
              </button>
            </div>
          </div>

          <div className="grid gap-2.5 border-t border-white/[0.06] pt-3 md:grid-cols-2 xl:grid-cols-12">
            <label className="xl:col-span-2">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">Username</span>
              <div className="relative"><UserRound className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" /><input className={`${inputClass} pl-9`} value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} placeholder="Tên đăng nhập" /></div>
            </label>
            <label className="xl:col-span-3">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">Account ID</span>
              <input className={`${inputClass} font-mono`} value={draft.accountId} onChange={(e) => setDraft({ ...draft, accountId: e.target.value })} placeholder="MongoDB ObjectId" />
            </label>
            <label className="xl:col-span-3">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">Session ID</span>
              <div className="relative"><Gamepad2 className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" /><input className={`${inputClass} pl-9 font-mono`} value={draft.sessionId} onChange={(e) => setDraft({ ...draft, sessionId: e.target.value })} placeholder="ObjectId hoặc none" /></div>
            </label>
            <fieldset className="md:col-span-2 xl:col-span-4">
              <legend className="mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">Khoảng thời gian</legend>
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="Từ ngày" type="date" onClick={(e) => openDatePicker(e.currentTarget)} className={inputClass} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
                <input aria-label="Đến ngày" type="date" onClick={(e) => openDatePicker(e.currentTarget)} className={inputClass} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
              </div>
            </fieldset>
          </div>
        </form>
      </MagicCard>

      {error && <div className="flex items-start gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}

      <MagicCard interactive={false} className="overflow-hidden !p-0">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4"><div><h2 className="text-sm font-bold text-white">Báo cáo mới nhất</h2><p className="mt-0.5 text-[11px] text-slate-500">Bấm vào một báo cáo để xem log của cả trận.</p></div><span className="font-mono text-[11px] text-slate-400">{result?.total ?? 0} kết quả</span></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1180px] text-left text-xs">
            <thead className="border-b border-white/[0.07] bg-white/[0.02] text-[10px] font-bold uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Người chơi</th><th className="px-4 py-3">Phòng / Session</th><th className="px-4 py-3">Sự cố</th><th className="px-4 py-3">Mô tả người chơi</th><th className="px-4 py-3">Mạng người chơi</th><th className="px-4 py-3">Phát sinh</th><th className="px-4 py-3">Server nhận</th><th className="px-5 py-3 text-right">Thao tác</th></tr></thead>
            <tbody className="divide-y divide-white/[0.05]">
              {loading ? <tr><td colSpan={8} className="px-5 py-16 text-center text-slate-500"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-amber-400" />Đang tải báo cáo...</td></tr> : reports.length === 0 ? <tr><td colSpan={8} className="px-5 py-16 text-center text-slate-500"><MessageSquareWarning className="mx-auto mb-2 h-6 w-6 text-slate-600" />Chưa có báo cáo phù hợp bộ lọc.</td></tr> : reports.map((report, index) => {
                const parsed = parseReportMessage(report.message)
                const session = report.sessionId || parsed.session || 'local'
                const isLocal = !OBJECT_ID_PATTERN.test(session)
                const netDown = (parsed.ownNetDown || '').toLowerCase() === 'true'
                const delay = deliveryDelay(report)
                const playerName = report.player?.displayName || report.player?.username || parsed.user || 'Không rõ'
                return <tr key={report.id || `${report.loggedAt}-${index}`} className="align-top transition hover:bg-white/[0.025]">
                  <td className="px-5 py-4"><p className="font-bold text-slate-200">{playerName}</p><p className="mt-1 font-mono text-[10px] text-slate-600">@{report.player?.username || parsed.user || '—'}</p></td>
                  <td className="px-4 py-4"><div className="flex items-center gap-1.5 font-bold text-amber-300"><Gamepad2 className="h-3.5 w-3.5" />{parsed.room || '—'}</div><p className="mt-1 max-w-[180px] truncate font-mono text-[10px] text-slate-600" title={session}>{isLocal ? 'Ngoài phiên (local)' : session}</p></td>
                  <td className="px-4 py-4"><span className="inline-flex rounded-full border border-rose-400/25 bg-rose-400/10 px-2 py-1 text-[10px] font-bold text-rose-300">{parsed.state || 'Không xác định'}</span><p className="mt-1.5 max-w-[180px] truncate text-[10px] text-slate-500">{parsed.scene || report.scene || 'Không rõ scene'}</p></td>
                  <td className="max-w-[280px] px-4 py-4"><p className={`line-clamp-2 text-[11px] leading-5 ${parsed.description?.trim() ? 'text-slate-300' : 'italic text-slate-600'}`} title={reportDescription(parsed)}>{reportDescription(parsed)}</p></td>
                  <td className="px-4 py-4">{netDown ? <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-rose-400/10 px-2 py-1 text-[10px] font-bold text-rose-300"><WifiOff className="h-3 w-3" /> Mất mạng</span> : <span className="text-[10px] font-semibold text-emerald-300">Không</span>}</td>
                  <td className="whitespace-nowrap px-4 py-4 font-mono text-[10px] text-slate-400">{formatDateTime(report.loggedAt)}</td>
                  <td className="whitespace-nowrap px-4 py-4"><p className="font-mono text-[10px] text-slate-400">{formatDateTime(report.receivedAt)}</p><p className={`mt-1 text-[9px] ${delay !== null && delay >= 60 ? 'text-amber-300' : 'text-slate-600'}`}>Trễ {formatDelay(delay)}</p></td>
                  <td className="px-5 py-4 text-right"><button type="button" onClick={() => void openReport(report)} className="rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-[10px] font-bold text-amber-200 hover:bg-amber-400/15">Xem log liên quan</button></td>
                </tr>
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-white/[0.07] px-5 py-4 text-[11px] text-slate-500"><p>Trang <strong className="text-slate-300">{result?.page ?? page}</strong> / {totalPages}</p><div className="flex gap-2"><button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-slate-300 disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /> Trước</button><button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={page >= totalPages || loading} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-slate-300 disabled:opacity-30">Sau <ChevronRight className="h-3.5 w-3.5" /></button></div></div>
      </MagicCard>

      {detail && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" onClick={() => setDetail(null)}>
        <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0c111c] shadow-2xl" onClick={(event) => event.stopPropagation()}>
          <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-gradient-to-r from-amber-400/[0.07] to-transparent px-5 py-4 sm:px-6"><div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">Điều tra sự cố</p><h2 className="mt-1 text-lg font-extrabold text-white">{detail.parsed.state || 'Báo cáo từ người chơi'} · {detail.parsed.room || 'Không rõ phòng'}</h2><p className="mt-1 text-[11px] text-slate-500">{detail.localFallback ? 'Không có Session ID — hiển thị log cùng người chơi trong khoảng ±10 phút.' : 'Toàn bộ log Dad và Child trong phiên chơi.'}</p></div><button type="button" onClick={() => setDetail(null)} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button></div>
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><div className="rounded-xl border border-white/10 bg-white/[0.025] p-3"><p className="text-[9px] uppercase tracking-wider text-slate-600">Người báo cáo</p><p className="mt-1 font-bold text-white">{detail.report.player?.displayName || detail.report.player?.username || detail.parsed.user || '—'}</p></div><div className="rounded-xl border border-white/10 bg-white/[0.025] p-3"><p className="text-[9px] uppercase tracking-wider text-slate-600">Scene</p><p className="mt-1 font-bold text-white">{detail.parsed.scene || detail.report.scene || '—'}</p></div><div className="rounded-xl border border-white/10 bg-white/[0.025] p-3"><p className="text-[9px] uppercase tracking-wider text-slate-600">Phát sinh</p><p className="mt-1 text-[11px] font-semibold text-white">{formatDateTime(detail.report.loggedAt)}</p></div><div className="rounded-xl border border-white/10 bg-white/[0.025] p-3"><p className="text-[9px] uppercase tracking-wider text-slate-600">Server nhận</p><p className="mt-1 text-[11px] font-semibold text-white">{formatDateTime(detail.report.receivedAt)}</p></div></div>
            <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-4">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-amber-400/70">Mô tả từ người chơi</p>
              <p className={`mt-2 text-sm leading-6 ${detail.parsed.description?.trim() ? 'text-slate-200' : 'italic text-slate-500'}`}>
                {reportDescription(detail.parsed)}
              </p>
            </div>
            {detail.localFallback && <div className="flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.07] p-3 text-[11px] leading-5 text-amber-100/80"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />Report có session=local nên không thể đối chiếu cả trận. Kết quả dưới đây được tìm theo username và thời gian quanh lúc lỗi.</div>}
            {!detail.localFallback && detail.result?.session && <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs"><div><p className="text-[9px] uppercase text-slate-600">Lobby</p><p className="mt-1 font-mono font-bold text-amber-300">{detail.result.session.lobbyCode}</p></div><div><p className="text-[9px] uppercase text-slate-600">Trạng thái</p><p className="mt-1 font-bold text-slate-200">{detail.result.session.status}</p></div>{detail.result.session.players.map((player) => <div key={`${player.accountId}-${player.sessionRole}`}><p className="text-[9px] uppercase text-slate-600">{player.sessionRole}</p><p className="mt-1 font-bold text-slate-200">{player.displayName}</p></div>)}</div>}
            {!detail.error && Object.keys(detail.levelCounts).length > 0 && <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc log theo level">
              <button
                type="button"
                disabled={detail.loading}
                aria-pressed={detail.levelFilter === ''}
                onClick={() => void loadDetailLogs(detail, '')}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition disabled:cursor-wait disabled:opacity-50 ${detail.levelFilter === '' ? 'border-white/40 bg-white/15 text-white ring-2 ring-white/10' : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'}`}
              >
                Tất cả: {Object.values(detail.levelCounts).reduce((sum, count) => sum + count, 0)}
              </button>
              {(['Log', 'Warning', 'Error', 'Exception', 'Assert'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  disabled={detail.loading}
                  aria-pressed={detail.levelFilter === level}
                  onClick={() => void loadDetailLogs(detail, detail.levelFilter === level ? '' : level)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition disabled:cursor-wait disabled:opacity-50 ${levelClass(level)} ${detail.levelFilter === level ? 'ring-2 ring-white/30 brightness-125' : 'opacity-75 hover:opacity-100'}`}
                >
                  {level}: {detail.levelCounts[level] ?? 0}
                </button>
              ))}
              {detail.levelFilter && <span className="ml-1 text-[10px] text-slate-500">Đang lọc: {detail.levelFilter}</span>}
            </div>}
            {detail.loading ? <div className="py-16 text-center text-xs text-slate-500"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-amber-400" />Đang tải log liên quan...</div> : detail.error ? <div className="flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-xs text-rose-200"><AlertTriangle className="h-4 w-4 shrink-0" />{detail.error}</div> : <div className="overflow-hidden rounded-xl border border-white/[0.08]"><div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3"><h3 className="text-xs font-bold text-white">Dòng thời gian log</h3><span className="font-mono text-[10px] text-slate-500">{detail.result?.total ?? 0} dòng · tối đa {DETAIL_LIMIT}</span></div><div className="divide-y divide-white/[0.05]">{(detail.result?.items ?? []).map((log, index) => <div key={log.id || `${log.loggedAt}-${index}`} className="grid gap-2 p-4 text-xs md:grid-cols-[185px_90px_150px_1fr]"><div className="font-mono text-[10px] text-slate-500"><p><Clock3 className="mr-1 inline h-3 w-3" />{formatDateTime(log.loggedAt)}</p><p className="mt-1 text-[9px] text-slate-600">Nhận: {formatDateTime(log.receivedAt)}</p></div><span><span className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${levelClass(log.level)}`}>{log.level}</span></span><span className="font-semibold text-slate-300">{log.player?.displayName || log.player?.username || 'Không rõ'} <small className="text-slate-600">· {log.player?.sessionRole || '—'}</small></span><div className="min-w-0"><p className="whitespace-pre-wrap break-words font-mono text-[10px] leading-5 text-slate-300">{log.message}</p>{log.stackTrace && <details className="mt-2"><summary className="cursor-pointer text-[9px] font-bold text-rose-300">Stack trace</summary><pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-[9px] leading-4 text-rose-200/70">{log.stackTrace}</pre></details>}<p className="mt-1 flex items-center gap-1 text-[9px] text-slate-600"><Server className="h-3 w-3" />{log.scene || '—'} · {log.platform || '—'} {log.appVersion ? `· v${log.appVersion}` : ''}</p></div></div>)}{(detail.result?.items ?? []).length === 0 && <div className="py-12 text-center text-xs text-slate-500">Không tìm thấy log liên quan.</div>}</div></div>}
          </div>
        </div>
      </div>}
    </div>
  )
}
