import { Eye, LogIn, ShieldCheck } from 'lucide-react';
import { NijerTallyLogo } from './BrandMark';

interface SplashScreenProps {
  onEnterDemo: () => void;
  onGoogleLogin: () => void;
  loadingAuth: boolean;
  authError: string | null;
}

export function SplashScreen({
  onEnterDemo,
  onGoogleLogin,
  loadingAuth,
  authError,
}: SplashScreenProps) {
  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-b from-[#E6FAEF] via-white to-[#ECFDF5] flex flex-col justify-between">
      {/* Full-width Top Organic Mint & Emerald Waves (eliminates blank top space) */}
      <div className="relative z-0 w-full h-36 sm:h-44 shrink-0 pointer-events-none select-none overflow-hidden">
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 400 160"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 0 L400 0 L400 108 C 310 142, 190 66, 0 118 Z"
            fill="#A7F3D0"
            fillOpacity="0.6"
          />
          <path
            d="M0 0 L400 0 L400 84 C 295 118, 165 44, 0 92 Z"
            fill="#34D399"
            fillOpacity="0.45"
          />
          <path
            d="M0 0 L400 0 L400 58 C 280 92, 130 22, 0 64 Z"
            fill="#0E8A44"
            fillOpacity="0.82"
          />
        </svg>

        {/* Soft ambient radial highlight */}
        <div className="absolute -bottom-12 left-1/2 -translate-x-1/2 w-80 h-32 rounded-full bg-emerald-200/40 blur-2xl" />
      </div>

      {/* Center Brand Hero & Sign-in Actions */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 -mt-6 pb-6 text-center">
        <div className="mb-3 p-3.5 rounded-3xl bg-white/95 shadow-lg shadow-emerald-900/10 border border-emerald-100">
          <NijerTallyLogo />
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-none text-[#0B2545] mb-1">
          নিজের
        </h1>
        <p className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-none text-[#0E8A44] mb-3">
          ট্যালি
        </p>
        <p className="text-base sm:text-lg font-semibold text-[#0B2545]/80 mb-7">
          হিসাব রাখুন, ব্যবসা বাড়ান
        </p>

        <div className="w-full max-w-sm space-y-3">
          <button
            type="button"
            onClick={onGoogleLogin}
            disabled={loadingAuth}
            className="w-full py-3.5 px-6 rounded-2xl bg-[#0E8A44] hover:bg-[#0B7338] text-white font-bold text-base shadow-lg shadow-emerald-900/15 flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-60"
          >
            <LogIn className="w-5 h-5" />
            <span>{loadingAuth ? 'লগইন হচ্ছে...' : 'গুগল দিয়ে লগইন করুন'}</span>
          </button>

          <button
            type="button"
            onClick={onEnterDemo}
            disabled={loadingAuth}
            className="w-full py-3 px-6 rounded-2xl bg-white border-2 border-[#0B2545]/15 hover:border-[#0B2545]/35 text-[#0B2545] font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60"
          >
            <Eye className="w-4 h-4 text-[#0E8A44]" />
            <span>গেস্ট ভিউ দেখুন</span>
          </button>

          <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-slate-600 leading-snug">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0E8A44] shrink-0" />
            <span>
              গুগল লগইনে ডাটা অটো-সিঙ্ক ও টিম অ্যাক্সেস পাবেন; গেস্ট ভিউ শুধু দেখার জন্য।
            </span>
          </div>

          {authError && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl py-2 px-3">
              {authError}
            </p>
          )}
        </div>
      </div>

      {/* Bottom Emerald Organic Wave Banner */}
      <div className="relative z-10 pt-14 pb-7 px-6 text-center text-white overflow-hidden shrink-0">
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 400 180"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 44 C 95 0, 210 72, 400 18 L 400 180 L 0 180 Z"
            fill="#86EFAC"
            fillOpacity="0.55"
          />
          <path
            d="M0 58 C 110 22, 235 80, 400 32 L 400 180 L 0 180 Z"
            fill="#1BB366"
            fillOpacity="0.75"
          />
          <path
            d="M0 68 C 130 34, 260 88, 400 44 L 400 180 L 0 180 Z"
            fill="#0F7642"
          />
        </svg>
        <div className="relative z-10">
          <p className="text-sm sm:text-base font-medium text-white/95">স্মার্ট ব্যবসার জন্য</p>
          <p className="text-lg sm:text-xl font-bold tracking-tight mb-4">স্মার্ট হিসাব</p>
          <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
            <span className="w-8 h-1.5 rounded-full bg-[#D9F99D]" />
            <span className="w-4 h-1.5 rounded-full bg-white/40" />
            <span className="w-2.5 h-1.5 rounded-full bg-white/40" />
          </div>
        </div>
      </div>
    </div>
  );
}
