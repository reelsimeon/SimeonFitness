import { TabId } from './Header';

interface AnimatedSimeonRibbonProps {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  onToast?: (msg: string) => void;
}

const TAB_LABELS: Record<TabId, string> = {
  tips: 'DAILY FEED',
  workouts: 'LIVE WORKOUTS',
  equipment: 'SF MODEL VIDEO ACADEMY',
  machines: 'AI MACHINE SCANNER',
  audio_glasses: 'SMART EYEWEAR AUDIO',
  tracker: 'DAILY TRACKER',
  food: 'NAIJA NUTRITION',
  calculator: 'HEALTH CALCULATOR',
  github_monitor: 'ATHLETE MONITOR',
  telegram: 'TELEGRAM BOT'
};

export function AnimatedSimeonRibbon({
  activeTab
}: AnimatedSimeonRibbonProps) {
  const activeLabel = TAB_LABELS[activeTab] || 'SIMEON FITNESS';

  const renderChristmasMarqueeSegment = (ariaHidden = false) => (
    <div
      aria-hidden={ariaHidden || undefined}
      className="flex items-center flex-nowrap whitespace-nowrap gap-5 pr-6 shrink-0"
    >
      <span className="animate-xmas-sign text-base leading-none">🎄</span>
      <span className="font-brand-kinetic text-base sm:text-lg font-extrabold uppercase tracking-tight bg-gradient-to-r from-red-600 via-orange-600 to-emerald-700 bg-clip-text text-transparent">
        MERRY CHRISTMAS
      </span>
      <span className="animate-xmas-sign-alt text-sm leading-none">❄️</span>
      <span className="font-brand-kinetic text-base sm:text-lg font-extrabold uppercase tracking-tight bg-gradient-to-r from-slate-950 via-orange-600 to-amber-500 bg-clip-text text-transparent">
        SIMEON FITNESS
      </span>
      <span className="animate-xmas-sign text-sm leading-none">🎁</span>
      <span className="text-[11px] font-black uppercase tracking-[0.18em] text-emerald-800">
        SEASON&apos;S GREETINGS
      </span>
      <span className="animate-xmas-sign-alt text-sm leading-none">⭐</span>
      <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-700">
        • {activeLabel} •
      </span>
      <span className="animate-xmas-sign text-base leading-none">🔔</span>
      <span className="text-[11px] font-black uppercase tracking-[0.18em] text-red-700">
        HAPPY HOLIDAYS &amp; STRONG TRAINING
      </span>
      <span className="animate-xmas-sign-alt text-sm leading-none">🎅</span>
      <span className="animate-xmas-sign text-sm leading-none">🦌</span>
      <span className="animate-xmas-sign-alt text-sm leading-none">✨</span>
    </div>
  );

  return (
    <div className="relative z-10 px-3.5 sm:px-4 pt-1.5 pb-2 pointer-events-auto">
      <div className="liquid-glass rounded-[20px] relative overflow-hidden border border-white/95 bg-gradient-to-r from-red-500/10 via-white/75 to-emerald-500/12 shadow-[0_10px_28px_-10px_rgba(220,38,38,0.22),0_6px_20px_-10px_rgba(16,185,129,0.25)]">
        {/* Festive Christmas Garland Top & Bottom Shimmer Lines */}
        <div aria-hidden="true" className="christmas-garland-line h-[3px] w-full absolute top-0 left-0 right-0 z-20" />
        <div aria-hidden="true" className="christmas-garland-line h-[2.5px] w-full absolute bottom-0 left-0 right-0 z-20 opacity-90" />

        {/* Specular Clear Liquid Glass Sheen Sweep */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/75 to-transparent animate-glass-sheen z-10"
        />

        {/* Full-Width Seamless Continuous Christmas Marquee */}
        <div className="relative z-10 flex items-center min-h-[48px] px-2 py-1.5">
          <div className="flex-1 min-w-0 overflow-hidden relative flex items-center h-9">
            {/* Soft edge fade masks so wordmark & decorations enter & exit cleanly */}
            <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-5 bg-gradient-to-r from-white/90 to-transparent z-10" />
            <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-5 bg-gradient-to-l from-white/90 to-transparent z-10" />

            <div className="animate-simeon-christmas flex items-center flex-nowrap whitespace-nowrap">
              {renderChristmasMarqueeSegment(false)}
              {renderChristmasMarqueeSegment(true)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
