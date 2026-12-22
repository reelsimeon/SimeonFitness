import { ShieldCheck } from 'lucide-react';
import { COACH_SIMEON_PORTRAIT } from '../data/exerciseVideoCatalog';

export function SimeonBrandBanner() {
  return (
    <section className="w-full max-w-[92rem] mx-auto px-2 sm:px-4 mb-6">
      <div className="liquid-glass-orange-green rounded-[44px] sm:rounded-[52px] py-8 sm:py-11 md:py-12 lg:py-14 text-white">
        {/* Dual-tone refractive liquid glass orbs */}
        <div
          aria-hidden="true"
          className="absolute -left-24 -top-28 w-[28rem] h-[28rem] bg-orange-400/65 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute left-1/4 -bottom-28 w-[22rem] h-[22rem] bg-amber-300/40 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 -bottom-28 w-[28rem] h-[28rem] bg-emerald-400/65 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute right-1/4 -top-24 w-[20rem] h-[14rem] bg-green-300/35 rounded-full blur-3xl pointer-events-none"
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

        {/* Full-Width Kinetic Right-to-Left SIMEON FITNESS Marquee Name */}
        <div className="relative z-10 w-full overflow-hidden py-1 sm:py-2 mb-5 sm:mb-6">
          <div className="animate-simeon-banner items-center">
            <h1 className="text-[3.75rem] sm:text-[5.5rem] md:text-[7rem] lg:text-[8rem] xl:text-[8.75rem] font-black font-brand-display tracking-tight text-white leading-[0.88] whitespace-nowrap drop-shadow-[0_10px_34px_rgba(2,6,23,0.58)] pr-12 sm:pr-20">
              SIMEON{' '}
              <span className="bg-gradient-to-r from-orange-100 via-white to-emerald-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span aria-hidden="true" className="mx-8 sm:mx-14 text-emerald-200/75 font-normal">·</span>
              SIMEON{' '}
              <span className="bg-gradient-to-r from-emerald-100 via-white to-orange-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span aria-hidden="true" className="mx-8 sm:mx-14 text-orange-200/75 font-normal">·</span>
            </h1>
            <span
              aria-hidden="true"
              className="text-[3.75rem] sm:text-[5.5rem] md:text-[7rem] lg:text-[8rem] xl:text-[8.75rem] font-black font-brand-display tracking-tight text-white leading-[0.88] whitespace-nowrap drop-shadow-[0_10px_34px_rgba(2,6,23,0.58)] pr-12 sm:pr-20 select-none"
            >
              SIMEON{' '}
              <span className="bg-gradient-to-r from-orange-100 via-white to-emerald-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span className="mx-8 sm:mx-14 text-emerald-200/75 font-normal">·</span>
              SIMEON{' '}
              <span className="bg-gradient-to-r from-emerald-100 via-white to-orange-200 bg-clip-text text-transparent">
                FITNESS
              </span>
              <span className="mx-8 sm:mx-14 text-orange-200/75 font-normal">·</span>
            </span>
          </div>
        </div>

        {/* Lower Brand Lockup Row: Portrait, Brand Description, and Access Panel */}
        <div className="relative z-10 px-6 sm:px-10 md:px-12 lg:px-14 flex flex-col xl:flex-row xl:items-center justify-between gap-6 lg:gap-8">
          <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-7 text-center sm:text-left min-w-0 flex-1">
            <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 rounded-[28px] sm:rounded-[32px] p-1.5 bg-gradient-to-br from-orange-200/90 via-white/80 to-emerald-200/90 shadow-[0_20px_50px_rgba(234,88,12,0.52),0_12px_36px_rgba(16,185,129,0.48),inset_0_1.5px_0_rgba(255,255,255,0.9)] shrink-0 backdrop-blur-2xl">
              <div className="w-full h-full rounded-[22px] sm:rounded-[26px] overflow-hidden bg-slate-900">
                <img
                  src={COACH_SIMEON_PORTRAIT}
                  alt="Coach Simeon"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-semibold tracking-wide text-white/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]">
                Official SF Athletics Brand
                <span aria-hidden="true" className="mx-2 text-emerald-200">·</span>
                Coach Simeon Performance
              </p>
              <p className="text-sm sm:text-base md:text-lg text-white/95 font-medium mt-2 drop-shadow-[0_2px_12px_rgba(0,0,0,0.4)] max-w-3xl">
                Personal Training · 15-Section Daily Fitness Guide · Live Workouts &amp; Nutrition
              </p>
            </div>
          </div>

          <div className="flex xl:flex-col items-center xl:items-end justify-center shrink-0">
            <div className="liquid-glass-lens-panel rounded-3xl px-5 py-3.5 text-center xl:text-right">
              <div className="inline-flex items-center gap-2 text-white text-sm font-bold whitespace-nowrap">
                <ShieldCheck className="w-4 h-4 text-emerald-200 shrink-0" />
                <span>All Access Enabled</span>
              </div>
              <p className="text-xs font-medium text-white/90 mt-1 whitespace-nowrap">
                Every workout &amp; daily guide unlocked
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

