import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Coins, ArrowUpRight } from 'lucide-react'

interface GlassHeaderProps {
  onMenu: () => void
  authed: boolean
  userName?: string
  portalLabel?: string
  onLogin: () => void
  onTopUp: () => void
  onPortal?: () => void
}

export default function GlassHeader({
  onMenu,
  authed,
  userName,
  portalLabel = 'Trang Player',
  onLogin,
  onTopUp,
  onPortal,
}: GlassHeaderProps) {
  const [scrolled, setScrolled] = useState(false)
  const initial = (userName || 'P').charAt(0).toUpperCase()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <motion.header
      initial={{ y: -32, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled
          ? 'bg-black/55 backdrop-blur-2xl shadow-[0_8px_32px_-12px_rgba(0,0,0,0.6)] border-b border-white/5'
          : 'bg-gradient-to-b from-black/80 via-black/40 to-transparent'
      }`}
    >
      <div className="w-full px-8 md:px-12 lg:px-16 h-20 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group">
          <motion.img
            src="/logo.jpg"
            alt="Hold My Hand Logo"
            whileHover={{ rotate: -8, scale: 1.08 }}
            transition={{ type: 'spring', stiffness: 240, damping: 14 }}
            className="h-10 sm:h-12 w-auto object-contain rounded-lg shadow-md"
          />
          <div className="flex flex-col">
            <span className="text-xl font-black tracking-tight text-white leading-none">
              HOLD MY HAND
            </span>
            <span className="text-[9px] tracking-widest text-slate-400 font-bold uppercase mt-0.5">
              GAME PORTAL CO-OP
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-4 sm:gap-6">
          <span className="hidden lg:inline-block text-xs font-bold tracking-[0.2em] text-amber-300/80 uppercase animate-pulse">
            BETTER, TOGETHER.
          </span>

          <button
            onClick={onTopUp}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold rounded-lg shadow-[0_0_20px_rgba(245,158,11,0.35)] transition-all"
          >
            <Coins className="w-3.5 h-3.5" />
            NẠP TIỀN
          </button>

          {authed && onPortal ? (
            <button
              onClick={onPortal}
              className="group inline-flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-white/10 border border-amber-400/35 hover:bg-amber-400/15 hover:border-amber-400/70 text-white text-xs font-bold transition-all shadow-[0_0_18px_rgba(245,158,11,0.12)]"
            >
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-[11px] font-black text-slate-950">
                {initial}
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0B0E14]" />
              </span>
              <span className="hidden sm:inline tracking-wide">{portalLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-amber-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </button>
          ) : (
            <button
              onClick={onLogin}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 bg-white/10 border border-white/20 hover:bg-white/20 text-white text-xs font-bold rounded-lg transition-all"
            >
              ĐĂNG NHẬP
            </button>
          )}

          <motion.button
            onClick={onMenu}
            whileHover={{ rotate: 90 }}
            transition={{ type: 'spring', stiffness: 240, damping: 16 }}
            className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white"
            aria-label="Toggle Menu"
          >
            <span className="block w-4 h-px bg-white" />
          </motion.button>
        </div>
      </div>
    </motion.header>
  )
}