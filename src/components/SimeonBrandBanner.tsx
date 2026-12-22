import { ShieldCheck } from 'lucide-react';
import { COACH_SIMEON_PORTRAIT } from '../data/exerciseVideoCatalog';

export function SimeonBrandBanner() {
  return (
    <section className="w-full max-w-none mx-auto px-0 sm:px-2 mb-8">
      <div className="liquid-glass-orange-green rounded-[48px] sm:rounded-[60px] min-h-[540px] sm:min-h-[680px] md:min-h-[780px] lg:min-h-[860px] py-16 sm:py-24 md:py-28 lg:py-32 flex flex-col justify-between text-white">
        {/* Dual-tone refractive liquid glass orbs */}
        <div
          aria-hidden="true"
          className="absolute -left-28 -top-32 w-[40rem] h-[40rem] bg-orange-400/65 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute left-1/4 -bottom-36 w-[34rem] h-[34rem] bg-amber-300/42 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -right-28 -bottom-32 w-[40rem] h-[40rem] bg-emerald-400/65 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute right-1/4 -top-28 w-[30rem] h-[22rem] bg-green-300/38 rounded-full blur-3xl pointer-events-none"
        />

        {/* Subtle liquid glass refractive arc highlights */}
        <div
          aria-hidden="true"
          className="absolute inset-x-10 top-0 h-[2px] bg-gradient-to-r from-orange-200/20 via-white/95 to-emerald-200/25 pointer-events-none z-10"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-14 bottom-0 h-[1.5px] bg-gradient-to-r from-orange-300/35 via-white/45 to-emerald-300/45 pointer-events-none z-10"
        />

        {/* Enlarged Top Crest & Brand Pill */}
        <div className="relative z-10 flex justify-center px-6">
          <div className="inline-flex items-center gap-3 px-6 py-2.5 rounded-full bg-white/15 backdrop-blur-xl border border-white/35 shadow-lg">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.95)]" />
            <span className="text-xs sm:text-sm md:text-base font-black uppercase tracking-[0.28em] text-white/95">
              Official SF Athletics Brand
            </span>
          </div>
        </div>

        {/* Full-Width Kinetic Right-to-Left SIMEON FITNESS Marquee Name */}
        <div className="relative z-10 w-full overflow-hidden py-6 sm:py-10">
          <div className="animate-simeon-banner items-center">
            <h1 className="text-[4.5rem] sm:text-[6.75rem] md:text-[8.75rem] lg:text-[10.5rem] xl:text-[12rem] font-black font-brand-display tracking-tight text-white leading-[0.88] whitespace-nowrap drop-shadow-[0_14px_42px_rgba(2,6,23,0.62)] pr-14 sm:pr-24">
              SIMEON{' '}
              <span className="bg-gradient-to-r from-orange-100 via-white to-emerald-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span aria-hidden="true" className="mx-10 sm:mx-16 text-emerald-200/80 font-normal">·</span>
              SIMEON{' '}
              <span className="bg-gradient-to-r from-emerald-100 via-white to-orange-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span aria-hidden="true" className="mx-10 sm:mx-16 text-orange-200/80 font-normal">·</span>
            </h1>
            <span
              aria-hidden="true"
              className="text-[4.5rem] sm:text-[6.75rem] md:text-[8.75rem] lg:text-[10.5rem] xl:text-[12rem] font-black font-brand-display tracking-tight text-white leading-[0.88] whitespace-nowrap drop-shadow-[0_14px_42px_rgba(2,6,23,0.62)] pr-14 sm:pr-24 select-none"
            >
              SIMEON{' '}
              <span className="bg-gradient-to-r from-orange-100 via-white to-emerald-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span className="mx-10 sm:mx-16 text-emerald-200/80 font-normal">·</span>
              SIMEON{' '}
              <span className="bg-gradient-to-r from-emerald-100 via-white to-orange-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span className="mx-10 sm:mx-16 text-orange-200/80 font-normal">·</span>
            </span>
          </div>
        </div>

        {/* Lower Brand Lockup Row: Enlarged Portrait/Logo, Brand Description, and Access Panel */}
        <div className="relative z-10 px-6 sm:px-12 md:px-16 lg:px-20 flex flex-col xl:flex-row xl:items-center justify-between gap-8 lg:gap-12">
          <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-9 text-center sm:text-left min-w-0 flex-1">
            <div className="w-36 h-36 sm:w-48 sm:h-48 md:w-56 md:h-56 lg:w-64 lg:h-64 rounded-[36px] sm:rounded-[44px] p-2 bg-gradient-to-br from-orange-200/95 via-white/85 to-emerald-200/95 shadow-[0_26px_65px_rgba(234,88,12,0.58),0_16px_48px_rgba(16,185,129,0.54),inset_0_2px_0_rgba(255,255,255,0.95)] shrink-0 backdrop-blur-2xl">
              <div className="w-full h-full rounded-[28px] sm:rounded-[36px] overflow-hidden bg-slate-900">
                <img
                  src={COACH_SIMEON_PORTRAIT}
                  alt="Coach Simeon"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <p className="text-sm sm:text-base md:text-lg font-bold tracking-wide text-white/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.4)]">
                SIMEON FITNESS
                <span aria-hidden="true" className="mx-2.5 text-emerald-200">·</span>
                Coach Simeon Performance
              </p>
              <p className="text-lg sm:text-xl md:text-2xl lg:text-[1.75rem] text-white font-semibold leading-snug drop-shadow-[0_3px_14px_rgba(0,0,0,0.45)] max-w-4xl">
                Personal Training · 15-Section Daily Fitness Guide · Live Workouts &amp; Nutrition
              </p>
            </div>
          </div>

          <div className="flex xl:flex-col items-center xl:items-end justify-center shrink-0">
            <div className="liquid-glass-lens-panel rounded-[32px] px-7 py-5 text-center xl:text-right">
              <div className="inline-flex items-center gap-2.5 text-white text-base sm:text-lg font-extrabold whitespace-nowrap">
                <ShieldCheck className="w-5 h-5 text-emerald-200 shrink-0" />
                <span>All Access Enabled</span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-white/90 mt-1.5 whitespace-nowrap">
                Every workout &amp; daily guide unlocked
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

