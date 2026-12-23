import { ShieldCheck } from 'lucide-react';
import { COACH_SIMEON_PORTRAIT } from '../data/exerciseVideoCatalog';

export function SimeonBrandBanner() {
  return (
    <section className="w-full max-w-none mx-auto px-0 mb-10">
      <div className="liquid-glass-orange-green rounded-[52px] sm:rounded-[68px] min-h-[760px] sm:min-h-[960px] md:min-h-[1160px] lg:min-h-[1320px] py-14 sm:py-20 md:py-24 flex flex-col justify-center gap-10 sm:gap-14 md:gap-16 lg:gap-20 text-white">
        {/* Dual-tone refractive liquid glass orbs */}
        <div
          aria-hidden="true"
          className="absolute -left-32 -top-36 w-[52rem] h-[52rem] bg-orange-400/65 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute left-1/4 -bottom-40 w-[44rem] h-[44rem] bg-amber-300/42 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -right-32 -bottom-36 w-[52rem] h-[52rem] bg-emerald-400/65 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute right-1/4 -top-32 w-[40rem] h-[28rem] bg-green-300/38 rounded-full blur-3xl pointer-events-none"
        />

        {/* Subtle liquid glass refractive arc highlights */}
        <div
          aria-hidden="true"
          className="absolute inset-x-10 top-0 h-[3px] bg-gradient-to-r from-orange-200/20 via-white/95 to-emerald-200/25 pointer-events-none z-10"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-14 bottom-0 h-[2px] bg-gradient-to-r from-orange-300/35 via-white/45 to-emerald-300/45 pointer-events-none z-10"
        />

        {/* Enlarged Top Crest & Brand Label */}
        <div className="relative z-10 flex justify-center px-6">
          <div className="inline-flex items-center gap-3.5 px-8 py-3.5 rounded-full bg-white/15 backdrop-blur-xl border border-white/40 shadow-xl">
            <span className="w-3.5 h-3.5 rounded-full bg-emerald-300 shadow-[0_0_16px_rgba(110,231,183,0.95)]" />
            <span className="text-sm sm:text-base md:text-xl font-black uppercase tracking-[0.28em] text-white">
              Official SF Athletics Brand
            </span>
          </div>
        </div>

        {/* Full-Width Oversized Kinetic Right-to-Left SIMEON FITNESS Marquee Name */}
        <div className="relative z-10 w-full overflow-hidden py-4 sm:py-6">
          <div className="animate-simeon-banner items-center">
            <h1 className="text-[6rem] sm:text-[9rem] md:text-[12rem] lg:text-[14.5rem] xl:text-[16.5rem] font-black font-brand-display tracking-tight text-white leading-[0.86] whitespace-nowrap drop-shadow-[0_18px_52px_rgba(2,6,23,0.68)] pr-16 sm:pr-28">
              SIMEON{' '}
              <span className="bg-gradient-to-r from-orange-100 via-white to-emerald-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span aria-hidden="true" className="mx-12 sm:mx-20 text-emerald-200/80 font-normal">·</span>
              SIMEON{' '}
              <span className="bg-gradient-to-r from-emerald-100 via-white to-orange-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span aria-hidden="true" className="mx-12 sm:mx-20 text-orange-200/80 font-normal">·</span>
            </h1>
            <span
              aria-hidden="true"
              className="text-[6rem] sm:text-[9rem] md:text-[12rem] lg:text-[14.5rem] xl:text-[16.5rem] font-black font-brand-display tracking-tight text-white leading-[0.86] whitespace-nowrap drop-shadow-[0_18px_52px_rgba(2,6,23,0.68)] pr-16 sm:pr-28 select-none"
            >
              SIMEON{' '}
              <span className="bg-gradient-to-r from-orange-100 via-white to-emerald-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span className="mx-12 sm:mx-20 text-emerald-200/80 font-normal">·</span>
              SIMEON{' '}
              <span className="bg-gradient-to-r from-emerald-100 via-white to-orange-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span className="mx-12 sm:mx-20 text-orange-200/80 font-normal">·</span>
            </span>
          </div>
        </div>

        {/* Lower Brand Lockup Row: 2x Larger Portrait/Logo, Brand Description, and Access Panel */}
        <div className="relative z-10 px-6 sm:px-12 md:px-16 lg:px-20 flex flex-col xl:flex-row xl:items-center justify-between gap-10 lg:gap-14">
          <div className="flex flex-col sm:flex-row items-center gap-8 sm:gap-12 text-center sm:text-left min-w-0 flex-1">
            <div className="w-52 h-52 sm:w-64 sm:h-64 md:w-80 md:h-80 lg:w-96 lg:h-96 rounded-[44px] sm:rounded-[56px] p-2.5 bg-gradient-to-br from-orange-200/95 via-white/90 to-emerald-200/95 shadow-[0_32px_80px_rgba(234,88,12,0.62),0_20px_60px_rgba(16,185,129,0.58),inset_0_2.5px_0_rgba(255,255,255,0.95)] shrink-0 backdrop-blur-2xl">
              <div className="w-full h-full rounded-[34px] sm:rounded-[46px] overflow-hidden bg-slate-900">
                <img
                  src={COACH_SIMEON_PORTRAIT}
                  alt="Coach Simeon"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-4">
              <p className="text-lg sm:text-xl md:text-2xl font-extrabold tracking-wide text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
                SIMEON FITNESS
                <span aria-hidden="true" className="mx-3 text-emerald-200">·</span>
                Coach Simeon Performance
              </p>
              <p className="text-xl sm:text-2xl md:text-3xl lg:text-4xl text-white font-bold leading-snug drop-shadow-[0_4px_16px_rgba(0,0,0,0.48)] max-w-4xl">
                Personal Training · 15-Section Daily Fitness Guide · Live Workouts &amp; Nutrition
              </p>
            </div>
          </div>

          <div className="flex xl:flex-col items-center xl:items-end justify-center shrink-0">
            <div className="liquid-glass-lens-panel rounded-[36px] px-9 py-6 text-center xl:text-right">
              <div className="inline-flex items-center gap-3 text-white text-lg sm:text-xl md:text-2xl font-black whitespace-nowrap">
                <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-200 shrink-0" />
                <span>All Access Enabled</span>
              </div>
              <p className="text-sm sm:text-base font-semibold text-white/95 mt-2 whitespace-nowrap">
                Every workout &amp; daily guide unlocked
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

