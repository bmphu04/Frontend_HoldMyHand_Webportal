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
  portalLabel = 'Trang người chơi',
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
          ? 'border-b border-white/10 bg-[#080a0e]/80 shadow-[0_8px_32px_-12px_rgba(0,0,0,0.72)] backdrop-blur-2xl'
          : 'bg-gradient-to-b from-black/80 via-black/30 to-transparent'
      }`}
    >
      <div className="w-full px-8 md:px-12 lg:px-16 h-20 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group">
          <motion.img
            src="/logo.jpg"
            alt="Biểu tượng Hold My Hand"
            whileHover={{ rotate: -8, scale: 1.08 }}
            transition={{ type: 'spring', stiffness: 240, damping: 14 }}
            className="h-10 sm:h-12 w-auto object-contain rounded-lg shadow-md"
          />
          <div className="flex flex-col">
            <span className="text-xl font-black leading-none tracking-tight text-[#fff4d6] drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]">
              HOLD MY HAND
            </span>
            <span className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-slate-300/80">
              CỔNG GAME HỢP TÁC
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-4 sm:gap-6">
          <span className="hidden text-xs font-bold uppercase tracking-[0.2em] text-[#f2d36f]/85 lg:inline-block">
            TỐT HƠN KHI CÙNG NHAU
          </span>

          <button
            onClick={onTopUp}
            className="inline-flex items-center gap-2 rounded-full border border-[#ffe99a]/65 bg-gradient-to-r from-[#f6d66f] to-[#dfa83c] px-4 py-2 text-xs font-extrabold text-[#173322] shadow-[0_8px_24px_-10px_rgba(242,199,92,0.85)] transition-all hover:from-[#ffe797] hover:to-[#efbd53]"
          >
            <Coins className="w-3.5 h-3.5" />
            NẠP TIỀN
          </button>

          {authed && onPortal ? (
            <button
              onClick={onPortal}
              className="group inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-black/30 py-1.5 pl-1.5 pr-3.5 text-xs font-bold text-[#fff4d6] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.9)] backdrop-blur-md transition-all hover:border-[#f2d36f]/45 hover:bg-black/45"
            >
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#f6d66f] to-[#d99c34] text-[11px] font-black text-[#173322]">
                {initial}
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0B0E14]" />
              </span>
              <span className="hidden sm:inline tracking-wide">{portalLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#f2d36f] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </button>
          ) : (
            <button
              onClick={onLogin}
              className="hidden items-center gap-2 rounded-full border border-white/20 bg-black/30 px-4 py-2 text-xs font-bold text-[#fff4d6] transition-all hover:border-[#f2d36f]/45 hover:bg-black/45 sm:inline-flex"
            >
              ĐĂNG NHẬP
            </button>
          )}

          <motion.button
            onClick={onMenu}
            whileHover={{ rotate: 90 }}
            transition={{ type: 'spring', stiffness: 240, damping: 16 }}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/25 text-[#fff4d6] transition-colors hover:bg-black/45"
            aria-label="Mở hoặc đóng menu"
          >
            <span className="block h-px w-4 bg-[#fff4d6]" />
          </motion.button>
        </div>
      </div>
    </motion.header>
  )
}
