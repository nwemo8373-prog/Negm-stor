import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STORE_ASSETS } from '../lib/assets';

const INTRO_SESSION_KEY = 'negm_cinematic_intro_seen';

interface CinematicIntroProps {
  installCelebration?: {
    title: string;
    subtitle: string;
    iconUrl?: string;
  } | null;
  onDismissInstallCelebration?: () => void;
}

export function CinematicIntro({
  installCelebration,
  onDismissInstallCelebration,
}: CinematicIntroProps) {
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!showIntro) return;
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(INTRO_SESSION_KEY, '1');
      } catch {
        // ignore storage errors
      }
      setShowIntro(false);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [showIntro]);

  useEffect(() => {
    if (!installCelebration || !onDismissInstallCelebration) return;
    const timer = window.setTimeout(() => {
      onDismissInstallCelebration();
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [installCelebration, onDismissInstallCelebration]);

  const dismissIntro = () => {
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    setShowIntro(false);
  };

  const active = Boolean(installCelebration) || showIntro;
  const isInstallMode = Boolean(installCelebration);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key={isInstallMode ? 'install-celebration' : 'store-intro'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040509]/96 negm-glass overflow-hidden select-none"
          role="dialog"
          aria-label={isInstallMode ? 'تأثير التثبيت السينمائي' : 'دخلة NEGM STORE السينمائية'}
        >
          {/* Cyber perspective grid & ambient dual aura */}
          <div
            className="absolute inset-0 opacity-25 pointer-events-none"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(59,130,246,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(124,58,237,0.18) 1px, transparent 1px)',
              backgroundSize: '42px 42px',
              maskImage: 'radial-gradient(circle at center, black 25%, transparent 80%)',
            }}
          />
          <div className="absolute w-[420px] h-[420px] rounded-full bg-blue-600/20 blur-[110px] pointer-events-none" />
          <div className="absolute w-[340px] h-[340px] rounded-full bg-violet-600/20 blur-[100px] translate-x-20 -translate-y-10 pointer-events-none" />

          {/* Laser Scan Beam */}
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-transparent via-blue-500/18 to-transparent negm-scan-sweep pointer-events-none" />

          {/* Skip / Close Button */}
          <button
            type="button"
            onClick={isInstallMode ? onDismissInstallCelebration : dismissIntro}
            className="absolute top-5 end-5 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/12 text-xs font-semibold text-slate-200 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>{isInstallMode ? 'متابعة' : 'تخطي'}</span>
          </button>

          {/* Center Geometric Energy Core */}
          <div className="relative flex flex-col items-center text-center px-6 max-w-md">
            <div className="relative w-52 h-52 flex items-center justify-center">
              {/* Shockwave pulse rings */}
              <div className="absolute inset-4 rounded-full border border-blue-400/50 negm-shockwave" />
              <div
                className="absolute inset-4 rounded-full border border-violet-400/45 negm-shockwave"
                style={{ animationDelay: '0.55s' }}
              />

              {/* Outer rotating geometric SVG HUD */}
              <svg
                viewBox="0 0 220 220"
                className="absolute inset-0 w-full h-full negm-spin-slow drop-shadow-[0_0_18px_rgba(59,130,246,0.45)]"
              >
                <defs>
                  <linearGradient id="cyberRingA" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" />
                    <stop offset="50%" stopColor="#8B5CF6" />
                    <stop offset="100%" stopColor="#22D3EE" />
                  </linearGradient>
                </defs>
                <circle
                  cx="110"
                  cy="110"
                  r="98"
                  fill="none"
                  stroke="url(#cyberRingA)"
                  strokeWidth="2.5"
                  strokeDasharray="34 14 10 14"
                />
                <polygon
                  points="110,16 191,63 191,157 110,204 29,157 29,63"
                  fill="none"
                  stroke="#60A5FA"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                />
              </svg>

              {/* Inner counter-rotating cyber octagon */}
              <svg
                viewBox="0 0 220 220"
                className="absolute inset-5 w-[calc(100%-40px)] h-[calc(100%-40px)] negm-spin-reverse"
              >
                <circle
                  cx="110"
                  cy="110"
                  r="94"
                  fill="none"
                  stroke="#A78BFA"
                  strokeOpacity="0.7"
                  strokeWidth="2"
                  strokeDasharray="18 22"
                />
                <rect
                  x="38"
                  y="38"
                  width="144"
                  height="144"
                  rx="24"
                  fill="none"
                  stroke="#38BDF8"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                />
              </svg>

              {/* Emblem Core */}
              <motion.div
                initial={{ scale: 0.45, rotate: -14, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 w-24 h-24 rounded-3xl p-1 bg-gradient-to-br from-blue-500 via-violet-500 to-cyan-400 shadow-[0_0_45px_rgba(59,130,246,0.6)]"
              >
                <img
                  src={installCelebration?.iconUrl || STORE_ASSETS.storeEmblem}
                  alt="NEGM STORE"
                  className="w-full h-full rounded-[20px] object-cover bg-[#06070B]"
                />
                {isInstallMode && (
                  <span className="absolute -bottom-2 -end-2 w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-lg border-2 border-[#06070B]">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                )}
              </motion.div>
            </div>

            <motion.div
              initial={{ y: 18, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.45 }}
              className="mt-4 space-y-2"
            >
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-widest uppercase text-cyan-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isInstallMode ? 'INSTALLATION READY' : 'PREMIUM ANDROID STORE'}</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {installCelebration?.title || 'NEGM STORE'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {installCelebration?.subtitle ||
                  'بوابة الألعاب وتطبيقات Android الموثقة · سرعة وأمان وأحدث الإصدارات'}
              </p>

              {/* Progress Sweep Bar */}
              <div className="w-56 h-1.5 mx-auto mt-4 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500 negm-progress-fill" />
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
