import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuthStore } from '@/stores/authStore'
import {
  Gamepad2,
  ArrowRight,
  X,
  Lock,
  Mail,
  Eye,
  EyeOff,
  LogOut,
  Sparkles,
  Coins,
  Download,
} from 'lucide-react'
import { notify } from '@/lib/toast'
import GlassHeader from '@/components/landing/GlassHeader'
import Mounted from '@/components/landing/Mounted'

// ──────────────────────────────────────────────────────────────────────────
// Homepage hero banner
// ──────────────────────────────────────────────────────────────────────────
const HERO_BANNER = {
  tagline: 'KHÔNG CHỈ LÀ MỘT TRÒ CHƠI',
  titleLine1: 'Một thế giới.',
  titleLine2: 'Hai người bạn.',
  description:
    'Cùng nhau khám phá những miền đất kỳ diệu, nơi mỗi thử thách đều vui hơn khi có một người bạn bên cạnh.',
  bgImage: '/banner-castle-wide.png',
}

const GAME_DOWNLOAD_URL = 'https://drive.google.com/drive/folders/1GOOKvbvLQEkJFVqdUTowaiMUXdSa63az'

const GAME_WORLDS = [
  {
    id: '01',
    title: 'Thành cổ trong đêm',
    tag: 'KHÁM PHÁ · BÍ ẨN',
    image: '/world-01-night-castle.png',
    description:
      'Theo con đường đá xuyên màn đêm, tiến về tòa thành cổ và khám phá những bí mật đang chờ phía trước.',
    accent: 'night',
  },
  {
    id: '02',
    title: 'Vượt thủy môn',
    tag: 'PHỐI HỢP · GIẢI ĐỐ',
    image: '/world-02-water-gate.png',
    description:
      'Cùng điều khiển các cơ quan, vượt qua mặt nước và mở cánh cổng đá để tiếp tục hành trình.',
    accent: 'water',
  },
  {
    id: '03',
    title: 'Đường đua trên không',
    tag: 'KỸ NĂNG · CHINH PHỤC',
    image: '/world-03-sky-course.png',
    description:
      'Giữ thăng bằng, căn chuẩn từng bước nhảy và chinh phục đường đua gỗ lơ lửng giữa tầng mây.',
    accent: 'sky',
  },
]

const ACCENT_GRADIENT: Record<string, string> = {
  night: 'from-emerald-400 via-amber-300 to-slate-950',
  water: 'from-cyan-400 via-blue-500 to-emerald-400',
  sky: 'from-sky-300 via-blue-500 to-orange-400',
}

// ──────────────────────────────────────────────────────────────────────────
// Hero Slide Background
// ──────────────────────────────────────────────────────────────────────────
function HeroBackground({ image }: { image: string }) {
  return (
    <div className="absolute inset-0">
      <img
        src={image}
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#07090c]/90 via-black/5 to-[#101722]/25" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/20 to-transparent" />
    </div>
  )
}

// ──────────────────────────────────────────────────────────────────────────
// World Card with a staggered entrance and focused gameplay preview
// ──────────────────────────────────────────────────────────────────────────
function WorldCard({
  world,
  index,
  onJoin,
}: {
  world: (typeof GAME_WORLDS)[number]
  index: number
  onJoin: () => void
}) {
  const [hover, setHover] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0, y: 48, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: 0.7,
        delay: index * 0.12,
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{ y: -10 }}
      whileTap={{ scale: 0.985 }}
      onHoverStart={() => setHover(true)}
      onHoverEnd={() => setHover(false)}
      onClick={onJoin}
      className="group relative cursor-pointer focus-visible:outline-none"
    >
      <motion.div
        className="relative aspect-[4/3] overflow-hidden rounded-2xl border bg-slate-900"
        animate={{
          borderColor: hover ? 'rgba(251,191,36,0.72)' : 'rgba(255,255,255,0.12)',
          boxShadow: hover
            ? '0 24px 70px -26px rgba(245,158,11,0.7), 0 0 0 1px rgba(251,191,36,0.18)'
            : '0 12px 36px -24px rgba(0,0,0,0.8)',
        }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
      >
        <motion.img
          src={world.image}
          alt={world.title}
          className="h-full w-full object-cover"
          animate={{
            scale: hover ? 1.065 : 1,
            x: hover ? (index === 2 ? -5 : 5) : 0,
          }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        />
        <div
          className={`absolute inset-0 bg-gradient-to-t ${
            ACCENT_GRADIENT[world.accent]
          } mix-blend-overlay transition-opacity duration-500 ${
            hover ? 'opacity-25' : 'opacity-0'
          }`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />

        {/* Light sweep */}
        <motion.div
          className="pointer-events-none absolute -inset-y-1/2 w-1/3 rotate-12 bg-gradient-to-r from-transparent via-white/20 to-transparent blur-md"
          initial={false}
          animate={{ x: hover ? '420%' : '-160%', opacity: hover ? 1 : 0 }}
          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
        />

        {/* CTA Arrow */}
        <motion.div
          className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-amber-400 text-slate-950"
          animate={{
            scale: hover ? 1.1 : 1,
            boxShadow: hover
              ? '0 0 32px rgba(251,191,36,0.8)'
              : '0 0 18px rgba(251,191,36,0.45)',
          }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        >
          <motion.span animate={{ x: hover ? 3 : 0 }} transition={{ duration: 0.25 }}>
            <ArrowRight className="h-5 w-5 stroke-[2.5]" />
          </motion.span>
        </motion.div>

        {/* Index tag */}
        <motion.div
          className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider text-amber-300 backdrop-blur-md"
          animate={{ y: hover ? -2 : 0, borderColor: hover ? 'rgba(251,191,36,0.5)' : 'rgba(255,255,255,0.1)' }}
          transition={{ duration: 0.3 }}
        >
          /{world.id}
        </motion.div>
      </motion.div>

      <div className="mt-5 flex items-start justify-between">
        <div>
          <motion.h3
            className="font-story text-xl font-bold text-[#fff4d6]"
            animate={{ x: hover ? 4 : 0, color: hover ? '#f2c75c' : '#fff4d6' }}
            transition={{ duration: 0.3 }}
          >
            {world.title}
          </motion.h3>
          <p className="text-[11px] font-bold tracking-widest text-slate-400 uppercase mt-1">
            {world.tag}
          </p>
          <p className="text-xs text-slate-400 mt-2 max-w-xs leading-relaxed line-clamp-2">
            {world.description}
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500 font-semibold pt-1">
          {world.id} / 03
        </span>
      </div>
    </motion.div>
  )
}

// ──────────────────────────────────────────────────────────────────────────
// Main Landing
// ──────────────────────────────────────────────────────────────────────────
export default function LandingHome() {
  const navigate = useNavigate()
  const { isAuthenticated, user, logout, login, isLoading } = useAuthStore()

  const [menuOpen, setMenuOpen] = useState(false)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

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

  const handleJoinClick = () => {
    if (isAuthenticated) navigate(portalPath)
    else navigate('/login')
  }

  const scrollToWorlds = () => {
    document.getElementById('worlds')?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (authMode === 'login') {
      try {
        const loggedUser = await login({ username, password })
        notify.success(
          `Chào mừng ${loggedUser.displayName || loggedUser.username}!`,
          'Đăng nhập thành công',
        )
        setShowAuthModal(false)
        if (loggedUser.role === 'Admin') navigate('/admin')
        else if (loggedUser.role === 'Moderator') navigate('/moderator')
        else navigate('/portal')
      } catch (err: any) {
        notify.error('Tài khoản hoặc mật khẩu không chính xác!', 'Đăng nhập thất bại')
      }
    } else {
      setShowAuthModal(false)
      navigate('/register')
    }
  }

  return (
    <div
      className="min-h-screen overflow-x-hidden bg-[#0B0E14] font-sans text-slate-100 selection:bg-amber-400 selection:text-slate-950"
    >
      {/* Layer 1: Full-screen game banner */}
      <GlassHeader
        onMenu={() => setMenuOpen(!menuOpen)}
        authed={isAuthenticated}
        userName={user?.displayName || user?.username}
        portalLabel={portalLabel}
        onLogin={() => navigate('/login')}
        onTopUp={() => navigate('/transaction')}
        onPortal={() => navigate(portalPath)}
      />

      {/* Drawer */}
      {menuOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-40 bg-[#06080e]/95 backdrop-blur-2xl flex flex-col justify-between p-8 md:p-12"
        >
          <div className="flex items-center justify-between w-full px-8 md:px-12 lg:px-16">
            <div className="flex items-center gap-3">
              <img src="/logo.jpg" alt="Logo" className="h-10 w-auto object-contain rounded-lg" />
              <span className="text-2xl font-black text-white">Hold My Hand</span>
            </div>
            <button
              onClick={() => setMenuOpen(false)}
              className="w-12 h-12 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          <nav className="w-full px-8 md:px-12 lg:px-16 space-y-6 text-3xl md:text-5xl font-black">
            {['Trang chủ', 'Thế giới Game'].map((label, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, x: -40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.08 }}
              >
                <a
                  href={['#hero', '#worlds'][i]}
                  onClick={() => setMenuOpen(false)}
                  className="inline-block transition-colors hover:text-[#f2c75c]"
                >
                  {label}
                </a>
              </motion.div>
            ))}
            <motion.div
              initial={{ opacity: 0, x: -40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.34 }}
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/transaction')
                }}
                className="inline-flex items-center gap-3 text-[#f2d36f] transition-colors hover:text-[#ffe797]"
              >
                Nạp tiền
              </button>
            </motion.div>
          </nav>
          <div className="w-full px-8 md:px-12 lg:px-16 flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 border-t border-white/10">
            {isAuthenticated && user ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-slate-300">
                  Chào mừng, <strong className="text-white">{user.displayName || user.username}</strong>
                </span>
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    navigate(portalPath)
                  }}
                  className="flex items-center gap-2 rounded-full border border-white/20 bg-black/30 px-4 py-2 text-sm font-bold text-[#fff4d6] transition-colors hover:bg-white/10"
                >
                  <Gamepad2 className="w-4 h-4" /> Về {portalLabel}
                </button>
                <button
                  onClick={() => {
                    logout()
                    setMenuOpen(false)
                  }}
                  className="px-4 py-2 bg-rose-500/20 text-rose-300 rounded-lg text-sm font-bold flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" /> Đăng xuất
                </button>
              </div>
            ) : (
              <div className="flex gap-4">
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    navigate('/login')
                  }}
                  className="rounded-full border border-[#ffe99a]/65 bg-gradient-to-r from-[#f6d66f] to-[#dfa83c] px-6 py-3 text-sm font-bold text-[#173322]"
                >
                  Đăng nhập
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    navigate('/register')
                  }}
                  className="rounded-full border border-white/20 bg-black/30 px-6 py-3 text-sm font-bold text-[#fff4d6]"
                >
                  Đăng ký
                </button>
              </div>
            )}
            <p className="text-xs text-slate-500">Made for two. Remembered forever.</p>
          </div>
        </motion.div>
      )}

      {/* Main */}
      <main className="relative z-10">
        {/* ─────────── HERO ─────────── */}
        <section id="hero" className="relative flex h-[100svh] min-h-[700px] w-full flex-col justify-between overflow-hidden">
          {/* Background layers */}
          <div className="absolute inset-0 z-0">
            <HeroBackground image={HERO_BANNER.bgImage} />
          </div>

          {/* Hero text */}
          <div className="relative z-10 flex w-full flex-1 flex-col justify-center px-6 pb-12 pt-28 sm:px-10 md:px-12 lg:px-16">
            <div className="max-w-3xl space-y-6">
              <Mounted delay={0.1}>
                <div className="inline-flex items-center gap-3">
                  <motion.span
                    animate={{ width: ['0%', '100%', '24px'] }}
                    transition={{ duration: 1.4, delay: 0.2 }}
                    className="h-0.5 rounded-full bg-[#f2c75c] shadow-[0_0_10px_rgba(242,199,92,0.75)]"
                  />
                  <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#f8d978] drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] sm:text-xs">
                    {HERO_BANNER.tagline}
                  </span>
                </div>
              </Mounted>

              <motion.h1
                initial={{ opacity: 0, y: 36, letterSpacing: '0' }}
                animate={{ opacity: 1, y: 0, letterSpacing: '0' }}
                transition={{ duration: 1, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="font-story text-5xl font-bold leading-[1.02] tracking-[-0.035em] text-[#fff4d6] sm:text-6xl md:text-7xl lg:text-8xl"
                style={{ textShadow: '0 5px 34px rgba(4,18,12,0.72)' }}
              >
                {HERO_BANNER.titleLine1}
                <br />
                <span className="bg-gradient-to-r from-[#fff0a8] via-[#f6cf63] to-[#e7ad3d] bg-clip-text text-transparent">
                  {HERO_BANNER.titleLine2}
                </span>
              </motion.h1>

              <Mounted delay={0.6}>
                <p className="max-w-xl text-sm font-medium leading-relaxed text-[#f1eddc] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] sm:text-base md:text-lg">
                  {HERO_BANNER.description}
                </p>
              </Mounted>

              <Mounted delay={0.8}>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <motion.a
                    href={GAME_DOWNLOAD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.94 }}
                    className="inline-flex items-center gap-2 rounded-full border border-[#ffe99a]/70 bg-gradient-to-r from-[#f6d66f] to-[#dfa83c] px-6 py-3.5 text-sm font-extrabold text-[#173322] shadow-[0_10px_30px_-12px_rgba(242,199,92,0.9)] transition-all hover:from-[#ffe797] hover:to-[#efbd53] hover:shadow-[0_14px_34px_-12px_rgba(242,199,92,1)]"
                  >
                    <Download className="w-4 h-4" />
                    Tải game
                  </motion.a>
                  {isAuthenticated && (
                    <motion.button
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => navigate(portalPath)}
                      className="inline-flex items-center gap-2 rounded-full border border-[#fff8df]/70 bg-[#fff4d6]/95 px-6 py-3.5 text-sm font-extrabold text-[#173322] shadow-[0_10px_28px_-14px_rgba(255,244,214,0.75)] transition-all hover:bg-[#fff9e9]"
                    >
                      <Gamepad2 className="w-4 h-4" />
                      Quay lại {portalLabel}
                    </motion.button>
                  )}
                  <motion.button
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={scrollToWorlds}
                    className="inline-flex items-center gap-2 rounded-full border border-[#f2d36f]/35 bg-black/35 px-6 py-3.5 text-sm font-bold text-[#f8f2df] shadow-[0_10px_28px_-16px_rgba(0,0,0,0.9)] backdrop-blur-md transition-all hover:border-[#f2d36f]/65 hover:bg-black/50"
                  >
                    <Sparkles className="h-4 w-4 text-[#f2d36f]" />
                    Khám phá thế giới
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => navigate('/transaction')}
                    className="inline-flex items-center gap-2 rounded-full border border-[#bde3f2]/45 bg-[#123e50]/80 px-6 py-3.5 text-sm font-extrabold text-[#e9f8fb] shadow-[0_10px_28px_-16px_rgba(16,82,104,0.9)] backdrop-blur-md transition-all hover:border-[#d8f1f7]/70 hover:bg-[#19546a]/90"
                  >
                    <Coins className="w-4 h-4" />
                    Nạp tiền
                  </motion.button>
                </div>
              </Mounted>
            </div>
          </div>

          {/* Game information */}
          <Mounted delay={1.0}>
            <div className="relative z-10 flex w-full flex-col gap-5 border-t border-white/15 bg-[#080a0e]/65 px-6 py-5 backdrop-blur-md sm:px-10 md:flex-row md:items-end md:gap-12 md:px-12 lg:px-16">
              <div className="min-w-0">
                <h2 className="mb-3 text-xs font-semibold tracking-wide text-slate-300">Genre</h2>
                <div className="flex flex-wrap gap-2">
                  {['Action Adventure', 'Platformer'].map((genre) => (
                    <span key={genre} className="inline-flex min-h-10 items-center rounded-full border border-white/20 bg-black/20 px-4 text-xs font-medium text-[#f5f0dc] sm:text-sm">
                      {genre}
                    </span>
                  ))}
                </div>
              </div>
              <div className="min-w-0">
                <h2 className="mb-3 text-xs font-semibold tracking-wide text-slate-300">Platforms</h2>
                <div className="flex flex-wrap gap-2">
                  {['PC'].map((platform) => (
                    <span key={platform} className="inline-flex min-h-10 items-center rounded-full border border-white/20 bg-black/20 px-4 text-xs font-medium text-[#f5f0dc] sm:text-sm">
                      {platform}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </Mounted>
        </section>

        {/* ─────────── WORLDS ─────────── */}
        <section id="worlds" className="relative py-28 w-full px-8 md:px-12 lg:px-16 overflow-hidden">
          {/* Decorative mist behind cards */}
          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#0B0E14] to-transparent pointer-events-none" />
          <div className="absolute left-[-20%] right-[-20%] top-1/3 h-64 bg-amber-500/[0.04] blur-3xl pointer-events-none" />

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-4 relative z-10"
          >
            <div>
              <div className="inline-flex items-center gap-3 mb-3">
                <motion.span
                  animate={{ width: ['0%', '100%', '24px'] }}
                  transition={{ duration: 1.4 }}
                  className="h-0.5 bg-amber-400 rounded-full shadow-[0_0_8px_rgba(255,197,41,0.8)]"
                />
                <span className="text-[11px] sm:text-xs font-bold tracking-[0.22em] text-amber-300 uppercase">
                  CHỌN CUỘC PHIÊU LƯU CỦA BẠN
                </span>
              </div>
              <h2 className="font-story text-4xl font-bold tracking-[-0.025em] text-[#fff4d6] sm:text-5xl md:text-6xl">
                Những thế giới đang chờ.
              </h2>
              <p className="text-slate-400 text-xs md:text-sm mt-3 max-w-xl">
                Từ thành cổ trong đêm đến thủy môn và đường đua trên mây — mỗi chặng đều cần hai người phối hợp để vượt qua.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-mono">03 / 03</span>
              <span className="text-slate-600">|</span>
              <span>WORLDS</span>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative z-10">
            {GAME_WORLDS.map((world, i) => (
              <WorldCard key={world.id} world={world} index={i} onJoin={handleJoinClick} />
            ))}
          </div>

          <div className="mt-16 pt-8 border-t border-white/5 flex items-center justify-between text-xs text-slate-500 relative z-10">
            <span>© 2026 Hold My Hand Portal</span>
            <span className="font-medium tracking-wide">Made for two. Remembered forever</span>
          </div>
        </section>

        <section className="relative isolate overflow-hidden border-t border-white/10 bg-[#090a0c]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_76%_52%,rgba(110,120,90,0.16),transparent_42%)]" />
          <div className="relative mx-auto grid min-h-[680px] max-w-[1200px] grid-cols-1 items-center gap-4 px-6 py-16 sm:px-10 md:px-12 lg:min-h-[100svh] lg:grid-cols-[0.9fr_1.1fr] lg:px-12 lg:py-16">
            <motion.div
              initial={{ opacity: 0, x: -28 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 max-w-[500px] py-8 font-['Outfit'] lg:py-14"
            >
              <h2 className="text-7xl font-light leading-none text-[#f0ede8] sm:text-8xl">
                Dad
              </h2>
              <p className="mt-10 max-w-[500px] text-base leading-8 text-[#d4d0ca] sm:text-lg sm:leading-9">
                A stubborn, big-hearted carpenter who traded weekend projects for long shifts and unpaid bills. Now, shrunk into a world of his own making, he&apos;s learning that the best thing he ever built was his family.
              </p>

              <div className="mt-12">
                <h3 className="mb-3 text-xs font-medium text-slate-400">Personality</h3>
                <div className="flex flex-wrap gap-2">
                  {['Protective', 'Hardworking', 'Warm-hearted'].map((trait) => (
                    <span
                      key={trait}
                      className="inline-flex min-h-8 items-center rounded-full border border-white/20 px-3 font-mono text-[11px] text-[#e3dfd8]"
                    >
                      {trait}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="relative mx-auto flex w-full max-w-[660px] items-center justify-center lg:absolute lg:inset-y-0 lg:right-0 lg:w-[56%]"
            >
              <img
                src="/dadPose-Photoroom.png"
                alt="Dad, nhân vật người cha"
                className="h-auto max-h-[760px] w-full object-contain object-center"
              />
            </motion.div>
          </div>
        </section>

        <section className="relative isolate overflow-hidden border-t border-white/10 bg-[#090a0c]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_28%_52%,rgba(110,120,90,0.16),transparent_42%)]" />
          <div className="relative mx-auto grid min-h-[680px] max-w-[1440px] grid-cols-1 items-center gap-4 px-6 py-16 sm:px-10 md:px-12 lg:grid-cols-[1.1fr_0.9fr] lg:px-16 lg:py-20">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="relative mx-auto flex w-full max-w-[620px] items-center justify-center lg:static"
            >
              <img
                src="/childPose-Photoroom.png"
                alt="Son, nhân vật cậu bé"
                className="h-auto max-h-[680px] w-full object-contain object-center"
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 28 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 max-w-xl py-8 font-['Outfit'] lg:py-14"
            >
              <p className="mb-5 text-[10px] font-bold uppercase tracking-[0.24em] text-amber-300/75">
                NHÂN VẬT · 02
              </p>
              <h2 className="text-6xl font-light leading-none text-[#f0ede8] sm:text-7xl md:text-8xl">
                Son
              </h2>
              <p className="mt-8 max-w-lg text-sm leading-7 text-[#d4d0ca] sm:text-base sm:leading-8">
                A cheerful boy who never goes anywhere without his headphones and a bright smile. For Son, every day is a brand-new song — he bounces along in his green sneakers, listens to the world around him, and turns little moments into happy melodies.
              </p>

              <div className="mt-10">
                <h3 className="mb-3 text-[11px] font-medium text-slate-400">Personality</h3>
                <div className="flex flex-wrap gap-2">
                  {['Cheerful', 'Music lover', 'Energetic'].map((trait) => (
                    <span
                      key={trait}
                      className="inline-flex min-h-8 items-center rounded-full border border-white/20 px-3 font-mono text-[11px] text-[#e3dfd8]"
                    >
                      {trait}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ─────────── FOOTER ─────────── */}
        <footer className="relative bg-[#06080e] border-t border-white/10 text-slate-400 py-12 text-xs overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/30 to-transparent" />
          <div className="w-full px-8 md:px-12 lg:px-16 flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
            <div className="flex items-center gap-3">
              <img src="/logo.jpg" alt="Logo" className="h-8 w-auto object-contain rounded-lg" />
              <span className="text-sm font-black text-white tracking-widest uppercase">
                HOLD MY HAND PORTAL
              </span>
            </div>
            <p className="text-slate-500 text-xs">
              © 2026 Hold My Hand Game Portal. Inspired by It Takes Two & Hazelight.
            </p>
          </div>
        </footer>
      </main>

      {/* Auth Modal */}
      {showAuthModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-8 shadow-2xl space-y-6"
          >
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute top-6 right-6 p-2 text-slate-400 hover:text-white rounded-full bg-white/5 hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-2 mb-1">
                <img src="/logo.jpg" alt="Hold My Hand" className="h-9 w-9 rounded-lg object-cover" />
                <span className="font-black text-xl text-white">Hold My Hand</span>
              </div>
              <h3 className="text-2xl font-bold text-white">
                {authMode === 'login' ? 'Đăng Nhập Portal' : 'Tạo Tài Khoản Mới'}
              </h3>
              <p className="text-xs text-slate-400">
                {authMode === 'login'
                  ? 'Đăng nhập để vào sảnh ghép đội và tiếp tục hành trình'
                  : 'Tham gia thế giới game portal co-op ngay hôm nay'}
              </p>
            </div>
            <form onSubmit={handleModalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Tên đăng nhập / Email
                </label>
                <div className="relative flex items-center bg-slate-950 border border-slate-800 rounded-xl">
                  <Mail className="w-4 h-4 ml-3 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Nhập username..."
                    className="w-full px-3 py-3 bg-transparent text-white text-sm placeholder-slate-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Mật khẩu</label>
                <div className="relative flex items-center bg-slate-950 border border-slate-800 rounded-xl">
                  <Lock className="w-4 h-4 ml-3 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-3 bg-transparent text-white text-sm placeholder-slate-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="mr-3 text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 bg-amber-400 text-slate-950 font-bold text-sm rounded-xl shadow-lg shadow-amber-400/20 hover:bg-amber-300 transition-all disabled:opacity-50"
              >
                {isLoading ? 'Đang xử lý...' : authMode === 'login' ? 'ĐĂNG NHẬP' : 'TIẾP TỤC ĐĂNG KÝ'}
              </button>
            </form>
            <div className="text-center pt-2 text-xs text-slate-400">
              {authMode === 'login' ? (
                <span>
                  Chưa có tài khoản?{' '}
                  <button
                    onClick={() => {
                      setShowAuthModal(false)
                      navigate('/register')
                    }}
                    className="font-bold text-amber-400 hover:underline"
                  >
                    Đăng ký tại đây
                  </button>
                </span>
              ) : (
                <span>
                  Đã có tài khoản?{' '}
                  <button
                    onClick={() => setAuthMode('login')}
                    className="font-bold text-amber-400 hover:underline"
                  >
                    Đăng nhập
                  </button>
                </span>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  )
}
