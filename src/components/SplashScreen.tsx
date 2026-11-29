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
    <div className="min-h-screen relative overflow-hidden bg-white flex flex-col justify-between">
      {/* Top-right organic mint wave */}
      <svg
        className="pointer-events-none absolute top-0 right-0 w-72 sm:w-96 h-64 opacity-90"
        viewBox="0 0 400 300"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M120 0 C 160 80, 260 110, 400 150 L 400 0 Z"
          fill="#D1FAE5"
        />
        <path
          d="M190 0 C 230 75, 310 95, 400 120 L 400 0 Z"
          fill="#6EE7B7"
          fillOpacity="0.55"
        />
        <path
          d="M250 0 C 280 55, 340 70, 400 90 L 400 0 Z"
          fill="#10B981"
          fillOpacity="0.45"
        />
      </svg>

      {/* Center brand hero */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pt-12 pb-6 text-center">
        <div className="mb-3">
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

          <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-slate-500 leading-snug">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0E8A44] shrink-0" />
            <span>
              গুগল লগইনে ডাটা অটো-সিঙ্ক ও টিম অ্যাক্সেস পাবেন; গেস্ট ভিউ শুধু দেখার জন্য।
            </span>
          </div>

          {authError && (
            <p className="text-xs text-rose-600 bg-rose-50 rounded-xl py-2 px-3">{authError}</p>
          )}
        </div>
      </div>

      {/* Bottom emerald organic wave banner */}
      <div className="relative z-10 pt-14 pb-7 px-6 text-center text-white overflow-hidden">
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
