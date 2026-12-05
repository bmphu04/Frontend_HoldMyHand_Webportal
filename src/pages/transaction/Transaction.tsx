import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Coins,
  Plus,
  RefreshCw,
  LogIn,
  ShieldCheck,
  Wallet,
  X,
  AlertCircle,
  CheckCircle2,
  ReceiptText,
  Gamepad2,
  Loader2,
  RotateCcw,
  QrCode,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react'
import axios from 'axios'
import { walletApi } from '@/api'
import { useAuthStore } from '@/stores'
import { notify } from '@/lib/toast'
import type { WalletOrderResponse, WalletPackage } from '@/types'

function createRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

type PaymentMethod = 'bank_qr' | 'sandbox'

const PAYMENT_TABS: { id: PaymentMethod; label: string }[] = [
  { id: 'bank_qr', label: 'Chuyển khoản QR (Ngân hàng)' },
  { id: 'sandbox', label: 'Sandbox Top-Up' },
]

function extractBalance(data: {
  balance?: number
  coins?: number
  coinBalance?: number
}): number {
  if (typeof data.balance === 'number') return data.balance
  if (typeof data.coins === 'number') return data.coins
  if (typeof data.coinBalance === 'number') return data.coinBalance
  return 0
}

function getCoinBreakdown(pkg: WalletPackage): { base: number; bonus: number } {
  if (typeof pkg.bonusCoins === 'number') {
    return {
      base: Math.max(0, pkg.coins - pkg.bonusCoins),
      bonus: pkg.bonusCoins,
    }
  }
  const estimatedBase = Math.floor(pkg.amountVnd / 100)
  if (estimatedBase > 0 && pkg.coins >= estimatedBase) {
    return {
      base: estimatedBase,
      bonus: pkg.coins - estimatedBase,
    }
  }
  return { base: pkg.coins, bonus: 0 }
}

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('en-US')} VND`
}

/**
 * Tiered golden coin artwork matching the dark-teal package banner style
 */
function CoinTierArtwork({ tier }: { tier: number }) {
  return (
    <div className="relative flex items-center justify-center h-24 w-full select-none">
      {/* Golden radial glow */}
      <div className="absolute w-28 h-20 rounded-full bg-amber-400/20 blur-2xl" />

      {/* Sparkle dots */}
      <span className="absolute top-3 left-1/3 w-1 h-1 rounded-full bg-amber-200/80 animate-pulse" />
      <span className="absolute top-6 right-1/3 w-1.5 h-1.5 rounded-full bg-yellow-300/70 animate-pulse" />
      <span className="absolute bottom-4 left-1/4 w-1 h-1 rounded-full bg-amber-300/60" />

      {tier <= 0 ? (
        /* Tier 1: Neat stack of golden hex coins */
        <svg viewBox="0 0 120 90" className="w-28 h-20 drop-shadow-[0_6px_14px_rgba(245,158,11,0.45)]">
          <defs>
            <linearGradient id="coinGold1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="coinFace1" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {/* Back stack */}
          <ellipse cx="47" cy="64" rx="20" ry="9" fill="#92400e" />
          <rect x="27" y="54" width="40" height="10" fill="url(#coinGold1)" />
          <ellipse cx="47" cy="54" rx="20" ry="9" fill="url(#coinFace1)" stroke="#fef3c7" strokeWidth="1" />
          <rect x="27" y="44" width="40" height="10" fill="url(#coinGold1)" />
          <ellipse cx="47" cy="44" rx="20" ry="9" fill="url(#coinFace1)" stroke="#fef3c7" strokeWidth="1" />
          <rect x="27" y="34" width="40" height="10" fill="url(#coinGold1)" />
          <ellipse cx="47" cy="34" rx="20" ry="9" fill="url(#coinFace1)" stroke="#fef3c7" strokeWidth="1.2" />
          {/* Front standing hex coin */}
          <polygon
            points="74,28 92,38 92,60 74,70 56,60 56,38"
            fill="url(#coinGold1)"
            stroke="#fef3c7"
            strokeWidth="1.8"
          />
          <polygon
            points="74,34 86,41 86,57 74,64 62,57 62,41"
            fill="url(#coinFace1)"
            opacity="0.85"
          />
          <polygon points="74,40 80,49 74,58 68,49" fill="#fef9c3" opacity="0.9" />
        </svg>
      ) : tier === 1 ? (
        /* Tier 2: Multiple lush coin stacks */
        <svg viewBox="0 0 140 90" className="w-32 h-20 drop-shadow-[0_6px_16px_rgba(245,158,11,0.5)]">
          <defs>
            <linearGradient id="coinGold2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="coinFace2" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {/* Left stack */}
          <ellipse cx="42" cy="66" rx="18" ry="8" fill="#78350f" />
          <rect x="24" y="56" width="36" height="10" fill="url(#coinGold2)" />
          <ellipse cx="42" cy="56" rx="18" ry="8" fill="url(#coinFace2)" stroke="#fef3c7" strokeWidth="1" />
          <rect x="24" y="46" width="36" height="10" fill="url(#coinGold2)" />
          <ellipse cx="42" cy="46" rx="18" ry="8" fill="url(#coinFace2)" stroke="#fef3c7" strokeWidth="1" />
          {/* Tall center stack */}
          <ellipse cx="70" cy="62" rx="19" ry="8.5" fill="#78350f" />
          <rect x="51" y="52" width="38" height="10" fill="url(#coinGold2)" />
          <ellipse cx="70" cy="52" rx="19" ry="8.5" fill="url(#coinFace2)" stroke="#fef3c7" strokeWidth="1" />
          <rect x="51" y="42" width="38" height="10" fill="url(#coinGold2)" />
          <ellipse cx="70" cy="42" rx="19" ry="8.5" fill="url(#coinFace2)" stroke="#fef3c7" strokeWidth="1" />
          <rect x="51" y="32" width="38" height="10" fill="url(#coinGold2)" />
          <ellipse cx="70" cy="32" rx="19" ry="8.5" fill="url(#coinFace2)" stroke="#fef3c7" strokeWidth="1" />
          <rect x="51" y="22" width="38" height="10" fill="url(#coinGold2)" />
          <ellipse cx="70" cy="22" rx="19" ry="8.5" fill="url(#coinFace2)" stroke="#fef3c7" strokeWidth="1.2" />
          {/* Right standing hex coins */}
          <polygon
            points="98,32 114,41 114,61 98,70 82,61 82,41"
            fill="url(#coinGold2)"
            stroke="#fef3c7"
            strokeWidth="1.8"
          />
          <polygon
            points="98,38 108,44 108,58 98,64 88,58 88,44"
            fill="url(#coinFace2)"
          />
          <polygon points="98,43 103,51 98,59 93,51" fill="#fef9c3" />
        </svg>
      ) : (
        /* Tier 3+: Treasure pouch overflowing with coins */
        <svg viewBox="0 0 140 90" className="w-32 h-20 drop-shadow-[0_6px_18px_rgba(245,158,11,0.55)]">
          <defs>
            <linearGradient id="pouchGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e40af" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="coinGold3" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          {/* Overflowing coins top */}
          <circle cx="58" cy="28" r="10" fill="url(#coinGold3)" stroke="#fef3c7" strokeWidth="1.2" />
          <circle cx="72" cy="24" r="11" fill="url(#coinGold3)" stroke="#fef3c7" strokeWidth="1.2" />
          <circle cx="84" cy="30" r="9" fill="url(#coinGold3)" stroke="#fef3c7" strokeWidth="1.2" />
          {/* Pouch body */}
          <path
            d="M46,36 C36,48 36,72 52,78 L88,78 C104,72 104,48 94,36 Z"
            fill="url(#pouchGrad)"
            stroke="#fbbf24"
            strokeWidth="2"
          />
          {/* Pouch tie */}
          <rect x="46" y="34" width="48" height="7" rx="3.5" fill="#f59e0b" />
          {/* Side coins */}
          <polygon
            points="35,54 45,60 45,72 35,78 25,72 25,60"
            fill="url(#coinGold3)"
            stroke="#fef3c7"
            strokeWidth="1.4"
          />
          <polygon
            points="105,54 115,60 115,72 105,78 95,72 95,60"
            fill="url(#coinGold3)"
            stroke="#fef3c7"
            strokeWidth="1.4"
          />
        </svg>
      )}
    </div>
  )
}

export default function Transaction() {
  const navigate = useNavigate()
  const { isAuthenticated, accessToken, user } = useAuthStore()
  const hasJwt = Boolean(isAuthenticated && accessToken)

  const portalPath =
    user?.role === 'Admin'
      ? '/admin'
      : user?.role === 'Moderator'
        ? '/moderator'
        : '/portal'
  const portalLabel =
    user?.role === 'Admin'
      ? 'Trang Admin'
      : user?.role === 'Moderator'
        ? 'Trang Moderator'
        : 'Trang Player'

  const [packages, setPackages] = useState<WalletPackage[]>([])
  const [balance, setBalance] = useState<number | null>(null)
  const [sandboxEnabled, setSandboxEnabled] = useState<boolean>(false)
  const [paymentEnabled, setPaymentEnabled] = useState<boolean>(true)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [activePayment, setActivePayment] = useState<PaymentMethod>('bank_qr')
  const [selectedPackage, setSelectedPackage] = useState<WalletPackage | null>(null)

  // Bank QR Order state (POST /api/wallet/orders & GET /api/wallet/orders/{orderCode})
  const [activeOrder, setActiveOrder] = useState<WalletOrderResponse | null>(null)
  const [checkingOrder, setCheckingOrder] = useState<boolean>(false)
  const [copiedOrderCode, setCopiedOrderCode] = useState<boolean>(false)

  // Top-up execution & idempotency state (Sandbox)
  const [pendingRequest, setPendingRequest] = useState<{
    packageId: string
    requestId: string
  } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [topUpError, setTopUpError] = useState<string | null>(null)
  const [isRetryableError, setIsRetryableError] = useState<boolean>(false)
  const [topUpReceipt, setTopUpReceipt] = useState<{
    transactionId: string
    orderCode?: string
    newBalance: number
    packageName: string
    addedCoins: number
  } | null>(null)

  const handleSelectPackage = (pkg: WalletPackage) => {
    setSelectedPackage(pkg)
    setTopUpError(null)
    setTopUpReceipt(null)
    setActiveOrder(null)
    setCopiedOrderCode(false)
    // Reuse existing pending requestId ONLY if retrying the exact same packageId
    if (!pendingRequest || pendingRequest.packageId !== pkg.packageId) {
      setPendingRequest({
        packageId: pkg.packageId,
        requestId: createRequestId(),
      })
      setIsRetryableError(false)
    }
  }

  const handleCloseModal = () => {
    if (isSubmitting) return
    setSelectedPackage(null)
    setTopUpError(null)
    setTopUpReceipt(null)
    setActiveOrder(null)
    setCopiedOrderCode(false)
  }

  const handleCopyOrderCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedOrderCode(true)
      notify.success(`Đã sao chép nội dung chuyển khoản: ${code}`)
      setTimeout(() => setCopiedOrderCode(false), 2000)
    } catch {
      notify.error('Không thể sao chép tự động, vui lòng copy thủ công.')
    }
  }

  const checkOrderStatus = useCallback(
    async (orderCode: string, manual = false) => {
      if (manual) setCheckingOrder(true)
      try {
        const order = await walletApi.getOrder(orderCode)
        setActiveOrder((prev) => ({
          ...prev,
          ...order,
          qrUrl: order.qrUrl ?? prev?.qrUrl,
        }))

        const normalizedStatus = (order.status || '').toUpperCase()
        if (normalizedStatus === 'PAID') {
          let latestBalance =
            typeof order.newBalance === 'number'
              ? order.newBalance
              : typeof order.balance === 'number'
                ? order.balance
                : null

          try {
            const balRes = await walletApi.getBalance()
            latestBalance = extractBalance(balRes)
          } catch {
            if (latestBalance === null && balance !== null && selectedPackage) {
              latestBalance = balance + (order.coins ?? selectedPackage.coins)
            }
          }

          if (latestBalance !== null) {
            setBalance(latestBalance)
          }

          const addedCoins = order.coins ?? selectedPackage?.coins ?? 0
          const pkgName = order.packageName ?? selectedPackage?.name ?? 'Gói nạp Coins'

          setTopUpReceipt({
            transactionId: order.transactionId || order.orderCode,
            orderCode: order.orderCode,
            newBalance: latestBalance ?? 0,
            packageName: pkgName,
            addedCoins,
          })
          setActiveOrder(null)
          notify.success(
            `Thanh toán thành công! +${addedCoins.toLocaleString('en-US')} Coins`,
            'Nạp tiền thành công'
          )
        } else if (
          normalizedStatus === 'EXPIRED' ||
          normalizedStatus === 'CANCELLED' ||
          normalizedStatus === 'FAILED'
        ) {
          setTopUpError(
            `Đơn hàng ${order.orderCode} đã ${
              normalizedStatus === 'EXPIRED'
                ? 'hết hạn'
                : normalizedStatus === 'CANCELLED'
                  ? 'bị hủy'
                  : 'thất bại'
            }. Vui lòng tạo mã QR mới.`
          )
        } else if (manual) {
          notify.info('Hệ thống chưa nhận được giao dịch. Vui lòng đợi vài giây sau khi chuyển khoản.')
        }
      } catch (err: unknown) {
        if (manual) {
          const msg =
            axios.isAxiosError(err) && typeof err.response?.data?.message === 'string'
              ? err.response.data.message
              : 'Không thể kiểm tra trạng thái đơn hàng.'
          notify.error(msg)
        }
      } finally {
        if (manual) setCheckingOrder(false)
      }
    },
    [balance, selectedPackage]
  )

  // Poll GET /api/wallet/orders/{orderCode} every 3s while QR order is PENDING
  useEffect(() => {
    if (!activeOrder?.orderCode) return
    if ((activeOrder.status || '').toUpperCase() !== 'PENDING') return

    const timer = setInterval(() => {
      void checkOrderStatus(activeOrder.orderCode, false)
    }, 3000)

    return () => clearInterval(timer)
  }, [activeOrder?.orderCode, activeOrder?.status, checkOrderStatus])

  const handleCreateQrOrder = async () => {
    if (!selectedPackage || !hasJwt || isSubmitting) return

    if (!paymentEnabled) {
      const msg = 'Cổng thanh toán chuyển khoản QR hiện đang tạm tắt trên hệ thống.'
      setTopUpError(msg)
      notify.error(msg)
      return
    }

    setIsSubmitting(true)
    setTopUpError(null)
    try {
      const order = await walletApi.createOrder(selectedPackage.packageId)
      setActiveOrder(order)
    } catch (err: unknown) {
      const isAxios = axios.isAxiosError(err)
      const status = isAxios ? err.response?.status : undefined
      const serverMsg =
        isAxios && typeof err.response?.data?.message === 'string'
          ? err.response.data.message
          : undefined

      if (status === 400) {
        const msg =
          serverMsg ||
          'Gói nạp này không còn tồn tại hoặc đã bị ẩn. Đang tải lại danh sách gói...'
        setTopUpError(msg)
        notify.error(msg, 'Gói nạp không khả dụng')
        void fetchWalletData()
      } else if (status === 403) {
        setPaymentEnabled(false)
        const msg = serverMsg || 'Cổng thanh toán QR hiện đang tạm tắt.'
        setTopUpError(msg)
        notify.error(msg)
      } else {
        const msg = serverMsg || 'Không thể tạo đơn thanh toán QR. Vui lòng thử lại.'
        setTopUpError(msg)
        notify.error(msg, 'Lỗi tạo đơn hàng')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmTopUp = async () => {
    if (!selectedPackage || !hasJwt || isSubmitting) return

    if (!sandboxEnabled) {
      const msg = 'Tính năng nạp Sandbox hiện đang tạm tắt trên hệ thống.'
      setTopUpError(msg)
      notify.error(msg)
      return
    }

    const requestId =
      pendingRequest && pendingRequest.packageId === selectedPackage.packageId
        ? pendingRequest.requestId
        : createRequestId()

    if (!pendingRequest || pendingRequest.packageId !== selectedPackage.packageId) {
      setPendingRequest({ packageId: selectedPackage.packageId, requestId })
    }

    setIsSubmitting(true)
    setTopUpError(null)

    try {
      const res = await walletApi.topUp({
        packageId: selectedPackage.packageId,
        requestId,
      })

      setBalance(res.coins)
      setPendingRequest(null)
      setIsRetryableError(false)
      setTopUpReceipt({
        transactionId: res.transactionId,
        newBalance: res.coins,
        packageName: selectedPackage.name,
        addedCoins: selectedPackage.coins,
      })
      notify.success(
        `Nạp thành công ${selectedPackage.name}. Số dư mới: ${res.coins.toLocaleString('en-US')} Coins`,
        'Giao dịch thành công',
      )
    } catch (err: unknown) {
      const isAxios = axios.isAxiosError(err)
      const status = isAxios ? err.response?.status : undefined
      const serverMsg =
        isAxios && typeof err.response?.data?.message === 'string'
          ? err.response.data.message
          : undefined

      if (!status || status >= 500) {
        // Network error or server timeout: keep the SAME requestId for safe idempotent retry
        setIsRetryableError(true)
        const msg =
          'Kết nối mạng gặp sự cố. Bạn có thể bấm "Thử lại giao dịch" — hệ thống sẽ gửi lại cùng mã giao dịch cũ để đảm bảo không cộng coin 2 lần.'
        setTopUpError(msg)
        notify.error('Lỗi kết nối mạng, vui lòng thử lại.', 'Giao dịch chưa hoàn tất')
      } else if (status === 400) {
        // Package hidden or no longer exists: reload package list
        setPendingRequest(null)
        setIsRetryableError(false)
        const msg =
          serverMsg ||
          'Gói nạp này không còn tồn tại hoặc đã bị ẩn. Đang tải lại danh sách gói...'
        setTopUpError(msg)
        notify.error(msg, 'Gói nạp không khả dụng')
        fetchWalletData()
      } else if (status === 401) {
        setIsRetryableError(false)
        const msg =
          serverMsg || 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.'
        setTopUpError(msg)
        notify.error(msg, 'Cần đăng nhập lại')
      } else if (status === 403) {
        // Sandbox disabled
        setSandboxEnabled(false)
        setPendingRequest(null)
        setIsRetryableError(false)
        const msg =
          serverMsg || 'Tính năng nạp Sandbox hiện đang bị tắt trên hệ thống.'
        setTopUpError(msg)
        notify.error(msg, 'Không thể thực hiện giao dịch')
      } else if (status === 409) {
        // requestId already used for another package: rotate to a fresh UUID
        setPendingRequest({
          packageId: selectedPackage.packageId,
          requestId: createRequestId(),
        })
        setIsRetryableError(false)
        const msg =
          serverMsg ||
          'Mã giao dịch đã được dùng cho gói khác. Hệ thống đã tạo mã mới, vui lòng xác nhận lại.'
        setTopUpError(msg)
        notify.error(msg, 'Trùng mã giao dịch')
      } else {
        setIsRetryableError(false)
        const msg = serverMsg || 'Giao dịch thất bại. Vui lòng thử lại sau.'
        setTopUpError(msg)
        notify.error(msg, 'Giao dịch thất bại')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const fetchWalletData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (hasJwt) {
        const res = await walletApi.getBalance()
        setBalance(extractBalance(res))
        if (typeof res.sandboxEnabled === 'boolean') {
          setSandboxEnabled(res.sandboxEnabled)
        }
        if (typeof res.paymentEnabled === 'boolean') {
          setPaymentEnabled(res.paymentEnabled)
        }
        if (Array.isArray(res.packages) && res.packages.length > 0) {
          setPackages(
            res.packages
              .filter((p) => p.isActive !== false)
              .sort((a, b) => a.sortOrder - b.sortOrder)
          )
        } else {
          // Fallback to public packages endpoint if balance response omits packages
          const pkgRes = await walletApi.getPackages()
          setPackages(
            (pkgRes.packages ?? [])
              .filter((p) => p.isActive !== false)
              .sort((a, b) => a.sortOrder - b.sortOrder)
          )
          if (typeof pkgRes.sandboxEnabled === 'boolean') {
            setSandboxEnabled(pkgRes.sandboxEnabled)
          }
          if (typeof pkgRes.paymentEnabled === 'boolean') {
            setPaymentEnabled(pkgRes.paymentEnabled)
          }
        }
      } else {
        // No JWT: only fetch public packages, do NOT request balance
        setBalance(null)
        const pkgRes = await walletApi.getPackages()
        setPackages(
          (pkgRes.packages ?? [])
            .filter((p) => p.isActive !== false)
            .sort((a, b) => a.sortOrder - b.sortOrder)
        )
        if (typeof pkgRes.sandboxEnabled === 'boolean') {
          setSandboxEnabled(pkgRes.sandboxEnabled)
        }
        if (typeof pkgRes.paymentEnabled === 'boolean') {
          setPaymentEnabled(pkgRes.paymentEnabled)
        }
      }
    } catch (err: any) {
      // If authenticated request failed, still try to load public packages so page remains usable
      if (hasJwt) {
        try {
          const pkgRes = await walletApi.getPackages()
          setPackages(
            (pkgRes.packages ?? [])
              .filter((p) => p.isActive !== false)
              .sort((a, b) => a.sortOrder - b.sortOrder)
          )
          setBalance(null)
          setError('Không thể tải số dư tài khoản. Vui lòng thử lại.')
          return
        } catch {
          // fall through to generic error
        }
      }
      const msg =
        err?.response?.data?.message ||
        'Không thể tải danh sách gói nạp. Vui lòng thử lại sau.'
      setError(typeof msg === 'string' ? msg : 'Không thể tải danh sách gói nạp.')
    } finally {
      setLoading(false)
    }
  }, [hasJwt])

  useEffect(() => {
    fetchWalletData()
  }, [fetchWalletData])

  return (
    <div className="min-h-screen w-full font-sans text-slate-100 bg-[#0B0E14] selection:bg-amber-400 selection:text-slate-950 relative overflow-x-hidden">
      {/* Ambient Background Glow matching LandingHome */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[780px] h-[360px] rounded-full bg-amber-500/[0.07] blur-[120px]" />
        <div className="absolute bottom-[-140px] right-[-120px] w-[520px] h-[520px] rounded-full bg-orange-500/[0.05] blur-[140px]" />
        <div className="absolute top-1/3 left-[-140px] w-[420px] h-[420px] rounded-full bg-amber-400/[0.04] blur-[120px]" />
      </div>

      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#080a0e]/80 backdrop-blur-2xl border-b border-white/10 shadow-[0_8px_32px_-12px_rgba(0,0,0,0.6)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-amber-300 transition-colors pr-3 border-r border-white/10"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Trang chủ</span>
            </Link>
            <Link to="/" className="flex items-center gap-2.5 group">
              <img
                src="/logo.jpg"
                alt="Hold My Hand"
                className="h-8 w-8 rounded-lg object-cover shadow-md border border-white/10"
              />
              <div className="flex flex-col">
                <span className="text-sm font-black tracking-tight text-white leading-none">
                  HOLD MY HAND
                </span>
                <span className="text-[10px] font-bold text-amber-300/85 tracking-widest uppercase mt-0.5">
                  Cổng Nạp Coins
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {hasJwt && user ? (
              <div className="flex items-center gap-2.5">
                <Link
                  to={portalPath}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/15 hover:bg-amber-400/15 hover:border-amber-400/40 text-slate-200 hover:text-amber-300 text-xs font-bold transition-all"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">{portalLabel}</span>
                </Link>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-bold shadow-[0_0_16px_rgba(245,158,11,0.15)]">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {balance !== null ? `${balance.toLocaleString('en-US')} Coins` : '...'}
                  </span>
                </div>
                <span className="hidden md:inline text-xs font-semibold text-slate-300">
                  {user.displayName || user.username}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all"
              >
                <LogIn className="w-3.5 h-3.5" />
                ĐĂNG NHẬP
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="bg-[#0f1320]/90 backdrop-blur-xl rounded-2xl shadow-[0_24px_70px_-20px_rgba(0,0,0,0.85)] border border-white/10 overflow-hidden">
          {/* Step 1: Account Info */}
          <div className="px-6 sm:px-8 pt-7 pb-6 border-b border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-lg font-extrabold text-white">
                  1. Thông tin tài khoản
                </h1>
                {hasJwt && user ? (
                  <p className="text-xs text-slate-400 mt-1">
                    Tài khoản đang đăng nhập:{' '}
                    <span className="font-bold text-amber-300">
                      {user.displayName || user.username}
                    </span>{' '}
                    ({user.username})
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 mt-1">
                    Bạn đang xem ở chế độ khách. Đăng nhập để kiểm tra số dư Coins và thực hiện nạp gói.
                  </p>
                )}
              </div>

              {hasJwt ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400/15 via-amber-500/10 to-orange-500/10 border border-amber-400/30 text-white shadow-[0_0_24px_rgba(245,158,11,0.12)]">
                    <Wallet className="w-4 h-4 text-amber-400" />
                    <div className="leading-tight">
                      <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                        Số dư hiện tại
                      </span>
                      <span className="text-sm font-extrabold text-amber-300">
                        {balance !== null
                          ? `${balance.toLocaleString('en-US')} Coins`
                          : 'Đang tải...'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={fetchWalletData}
                    disabled={loading}
                    title="Làm mới số dư"
                    className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:text-amber-300 hover:border-amber-400/40 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400/10 border border-amber-400/40 text-amber-300 hover:bg-amber-400/20 text-xs font-bold transition-colors shrink-0"
                >
                  <LogIn className="w-4 h-4" />
                  Đăng nhập để xem số dư
                </button>
              )}
            </div>
          </div>

          {/* Step 2: Package Selection (same layout, dark gold theme matching homepage) */}
          <div className="px-6 sm:px-8 py-7">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-xl font-extrabold text-white">2. Chọn gói</h2>
              {paymentEnabled ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold tracking-wide">
                  <QrCode className="w-3.5 h-3.5" />
                  Thanh toán QR Ngân hàng (SePay)
                </span>
              ) : sandboxEnabled ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-[11px] font-bold tracking-wide">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Chế độ Sandbox (Thử nghiệm)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] font-bold tracking-wide">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Cổng thanh toán đang tạm tắt
                </span>
              )}
            </div>

            {/* Sub-header: Icon + Danh sách gói */}
            <div className="flex items-center gap-2 mb-5">
              <div className="w-6 h-6 rounded-md bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
                <ReceiptText className="w-4 h-4" />
              </div>
              <span className="text-sm font-bold text-amber-300">Danh sách gói</span>
            </div>

            {/* Payment Method Tabs */}
            <div className="flex flex-wrap items-center gap-3 mb-6">
              {PAYMENT_TABS.filter((tab) =>
                tab.id === 'sandbox' ? sandboxEnabled : true
              ).map((tab) => {
                const isActive = activePayment === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivePayment(tab.id)}
                    className={`px-4 py-2.5 rounded-lg text-sm transition-all ${
                      isActive
                        ? 'border-2 border-amber-400 text-amber-300 font-bold bg-amber-400/10 shadow-[0_0_20px_rgba(245,158,11,0.18)]'
                        : 'border border-white/15 text-slate-300 font-medium bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/25'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            {/* Error Banner */}
            {error && (
              <div className="mb-6 flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={fetchWalletData}
                  className="text-xs font-bold underline hover:text-rose-200 shrink-0"
                >
                  Thử lại
                </button>
              </div>
            )}

            {/* Package Cards Grid */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="rounded-xl border border-white/10 overflow-hidden bg-[#121726] animate-pulse"
                  >
                    <div className="h-40 bg-white/5" />
                    <div className="p-4 space-y-3">
                      <div className="h-4 w-28 bg-white/10 rounded" />
                      <div className="flex items-center justify-between">
                        <div className="h-5 w-24 bg-white/10 rounded" />
                        <div className="w-9 h-9 bg-white/10 rounded-md" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : packages.length === 0 ? (
              <div className="py-14 text-center rounded-xl border border-dashed border-white/15 bg-white/[0.02]">
                <Coins className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-400">
                  Hiện chưa có gói nạp nào khả dụng.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {packages.map((pkg, idx) => {
                  const { base, bonus } = getCoinBreakdown(pkg)
                  const isSelected = selectedPackage?.packageId === pkg.packageId
                  return (
                    <motion.div
                      key={pkg.packageId}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: idx * 0.05 }}
                      whileHover={{ y: -4 }}
                      onClick={() => handleSelectPackage(pkg)}
                      className={`group cursor-pointer rounded-xl bg-[#121726] border transition-all overflow-hidden flex flex-col ${
                        isSelected
                          ? 'border-amber-400 ring-2 ring-amber-400/25 shadow-[0_0_32px_-8px_rgba(245,158,11,0.45)]'
                          : 'border-white/10 shadow-[0_6px_24px_-8px_rgba(0,0,0,0.65)] hover:shadow-[0_14px_36px_-10px_rgba(245,158,11,0.3)] hover:border-amber-400/50'
                      }`}
                    >
                      {/* Top Dark Artwork Banner */}
                      <div className="relative bg-gradient-to-b from-[#080b13] via-[#111728] to-[#090d17] px-4 pt-4 pb-3 flex flex-col items-center justify-between border-b border-white/5">
                        {/* Subtle warm radial light */}
                        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.14),transparent_70%)] pointer-events-none" />

                        <CoinTierArtwork tier={idx} />

                        {/* Dark Horizontal Coin + Bonus Ribbon */}
                        <div className="relative z-10 mt-2 w-full py-1.5 px-3 rounded bg-black/65 border border-amber-400/30 flex items-center justify-center gap-1.5">
                          <span className="inline-flex items-center justify-center w-4 h-4 rounded-sm bg-amber-400/20 text-amber-300">
                            <Coins className="w-3 h-3" />
                          </span>
                          <span className="text-xs font-bold tracking-wide text-amber-200">
                            {base.toLocaleString('en-US')} + {bonus.toLocaleString('en-US')} Bonus
                          </span>
                        </div>
                      </div>

                      {/* Bottom Dark Info Area */}
                      <div className="p-4 flex-1 flex flex-col justify-between bg-[#121726]">
                        <h3 className="text-sm font-semibold text-slate-200 group-hover:text-white transition-colors">
                          {pkg.name}
                        </h3>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-[15px] font-extrabold text-amber-400">
                            {formatVnd(pkg.amountVnd)}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleSelectPackage(pkg)
                            }}
                            aria-label={`Chọn ${pkg.name}`}
                            className="w-9 h-9 rounded-md bg-gradient-to-br from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 active:scale-95 text-slate-950 flex items-center justify-center shadow-[0_0_16px_rgba(245,158,11,0.3)] transition-all"
                          >
                            <Plus className="w-4 h-4 stroke-[2.75]" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Package Detail / Checkout Confirmation Modal */}
      <AnimatePresence>
        {selectedPackage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCloseModal}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#0f1320] rounded-2xl shadow-2xl border border-white/10 overflow-hidden text-slate-100"
            >
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white">
                  {topUpReceipt
                    ? 'Nạp Coins thành công'
                    : activeOrder
                      ? 'Quét mã QR để thanh toán'
                      : 'Chi tiết gói nạp'}
                </h3>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isSubmitting}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {topUpReceipt ? (
                <div className="p-6 space-y-5">
                  <div className="flex flex-col items-center text-center space-y-2 pt-1">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <p className="text-base font-extrabold text-white">
                      +{topUpReceipt.addedCoins.toLocaleString('en-US')} Coins
                    </p>
                    <p className="text-xs text-slate-400">
                      Giao dịch gói <strong className="text-slate-200">{topUpReceipt.packageName}</strong> đã hoàn tất.
                    </p>
                  </div>

                  <div className="space-y-2.5 text-sm bg-white/[0.03] border border-white/10 rounded-xl p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Số dư mới</span>
                      <span className="font-extrabold text-amber-300">
                        {topUpReceipt.newBalance.toLocaleString('en-US')} Coins
                      </span>
                    </div>
                    {topUpReceipt.orderCode && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <span className="text-slate-400">Mã đơn hàng</span>
                        <span className="font-mono text-xs text-slate-200">
                          {topUpReceipt.orderCode}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <span className="text-slate-400">Mã giao dịch</span>
                      <span className="font-mono text-xs text-slate-200 truncate max-w-[210px]" title={topUpReceipt.transactionId}>
                        {topUpReceipt.transactionId}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-sm font-extrabold shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all"
                  >
                    Hoàn tất
                  </button>
                </div>
              ) : activeOrder ? (
                /* ─── SEPAY BANK QR PAYMENT VIEW ─── */
                <div className="p-6 space-y-4">
                  {/* QR Image */}
                  {activeOrder.qrUrl ? (
                    <div className="flex flex-col items-center gap-2.5">
                      <div className="p-3 rounded-2xl bg-white shadow-lg">
                        <img
                          src={activeOrder.qrUrl}
                          alt={`QR thanh toán ${activeOrder.orderCode}`}
                          className="w-52 h-52 object-contain"
                        />
                      </div>
                      <a
                        href={activeOrder.qrUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Mở ảnh QR trong tab mới
                      </a>
                    </div>
                  ) : null}

                  {/* Order Transfer Details */}
                  <div className="space-y-2.5 text-xs bg-white/[0.03] border border-white/10 rounded-xl p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Số tiền chuyển khoản</span>
                      <span className="font-mono font-extrabold text-amber-300 text-sm">
                        {formatVnd(activeOrder.amountVnd ?? selectedPackage.amountVnd)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <span className="text-slate-400">Nội dung chuyển khoản</span>
                      <button
                        type="button"
                        onClick={() => void handleCopyOrderCode(activeOrder.orderCode)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-400/15 border border-amber-400/40 text-amber-300 font-mono font-bold hover:bg-amber-400/25 transition-colors"
                      >
                        <span>{activeOrder.orderCode}</span>
                        {copiedOrderCode ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <span className="text-slate-400">Trạng thái đơn hàng</span>
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-amber-300">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {activeOrder.status || 'PENDING'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/25 text-amber-200 text-[11px] leading-relaxed">
                    Vui lòng giữ nguyên nội dung chuyển khoản là{' '}
                    <strong className="font-mono text-white">{activeOrder.orderCode}</strong> để hệ thống tự động cộng{' '}
                    <strong>{(activeOrder.coins ?? selectedPackage.coins).toLocaleString('en-US')} Coins</strong> ngay sau khi nhận được tiền.
                  </div>

                  {topUpError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                      <span>{topUpError}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveOrder(null)
                        setTopUpError(null)
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-white/5 border border-white/15 text-slate-200 text-xs font-bold hover:bg-white/10 transition-colors"
                    >
                      Đổi gói khác
                    </button>
                    <button
                      type="button"
                      disabled={checkingOrder}
                      onClick={() => void checkOrderStatus(activeOrder.orderCode, true)}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {checkingOrder ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Đang kiểm tra...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3.5 h-3.5" />
                          Kiểm tra thanh toán
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-6 space-y-4">
                  <div className="p-4 rounded-xl bg-gradient-to-r from-[#080b13] to-[#151c30] border border-amber-400/25 text-white flex items-center justify-between">
                    <div>
                      <p className="text-xs text-slate-400">Gói đã chọn</p>
                      <p className="text-base font-bold mt-0.5 text-white">{selectedPackage.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-400">Nhận được</p>
                      <p className="text-base font-extrabold text-amber-300 mt-0.5">
                        {selectedPackage.coins.toLocaleString('en-US')} Coins
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                      <span className="text-slate-400">Phương thức</span>
                      <span className="font-semibold text-slate-100">
                        {PAYMENT_TABS.find((t) => t.id === activePayment)?.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                      <span className="text-slate-400">Tổng thanh toán</span>
                      <span className="font-extrabold text-amber-400 text-base">
                        {formatVnd(selectedPackage.amountVnd)}
                      </span>
                    </div>
                    {hasJwt && balance !== null && (
                      <div className="flex items-center justify-between py-1.5">
                        <span className="text-slate-400">Số dư sau nạp (dự kiến)</span>
                        <span className="font-bold text-emerald-400">
                          {(balance + selectedPackage.coins).toLocaleString('en-US')} Coins
                        </span>
                      </div>
                    )}
                  </div>

                  {topUpError && (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2 leading-relaxed">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                      <span>{topUpError}</span>
                    </div>
                  )}

                  {!hasJwt ? (
                    <div className="p-3.5 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-200 text-xs leading-relaxed">
                      Bạn cần đăng nhập tài khoản để thực hiện giao dịch nạp gói này.
                    </div>
                  ) : activePayment === 'bank_qr' && !paymentEnabled ? (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs leading-relaxed">
                      Cổng thanh toán QR ngân hàng hiện đang tạm tắt trên hệ thống.
                    </div>
                  ) : activePayment === 'sandbox' && !sandboxEnabled ? (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs leading-relaxed">
                      Tính năng nạp Sandbox hiện đang tạm tắt trên hệ thống.
                    </div>
                  ) : (
                    !topUpError && (
                      <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                        <span>
                          Tài khoản <strong>{user?.displayName || user?.username}</strong> sẽ nhận{' '}
                          <strong>{selectedPackage.coins.toLocaleString('en-US')} Coins</strong>{' '}
                          {activePayment === 'bank_qr'
                            ? 'sau khi quét mã QR và chuyển khoản thành công.'
                            : 'ngay sau khi xác nhận.'}
                        </span>
                      </div>
                    )
                  )}

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      disabled={isSubmitting}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-white/5 border border-white/15 text-slate-200 text-sm font-semibold hover:bg-white/10 transition-colors disabled:opacity-40"
                    >
                      Đóng
                    </button>
                    {!hasJwt ? (
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-sm font-extrabold shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all flex items-center justify-center gap-2"
                      >
                        <LogIn className="w-4 h-4" />
                        Đăng nhập ngay
                      </button>
                    ) : activePayment === 'bank_qr' ? (
                      <button
                        type="button"
                        onClick={handleCreateQrOrder}
                        disabled={isSubmitting || !paymentEnabled}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-sm font-extrabold shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Đang tạo QR...
                          </>
                        ) : (
                          <>
                            <QrCode className="w-4 h-4" />
                            Tạo mã QR thanh toán
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleConfirmTopUp}
                        disabled={isSubmitting || !sandboxEnabled}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-sm font-extrabold shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Đang xử lý...
                          </>
                        ) : isRetryableError ? (
                          <>
                            <RotateCcw className="w-4 h-4" />
                            Thử lại giao dịch
                          </>
                        ) : (
                          'Xác nhận nạp'
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
