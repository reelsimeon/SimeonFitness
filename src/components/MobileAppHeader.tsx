import {
  Share2,
  User
} from 'lucide-react';
import appIconImg from '../assets/images/simeon_fitness_icon_1788605387289.jpg';
import { MemberProfile } from '../types';
import { TabId } from './Header';

interface MobileAppHeaderProps {
  memberProfile: MemberProfile | null;
  streakCount?: number;
  hasActiveSubscription?: boolean;
  onOpenShare: () => void;
  onOpenSignUp: () => void;
  setActiveTab: (tab: TabId) => void;
}

export function MobileAppHeader({
  memberProfile,
  onOpenShare,
  onOpenSignUp,
  setActiveTab
}: MobileAppHeaderProps) {
  return (
    <header className="relative z-20 liquid-screen-light border-b border-slate-200/60 px-3.5 py-2.5">
      <div className="relative z-10 flex items-center justify-between gap-2 min-h-[56px]">
        {/* Brand Crest */}
        <button
          type="button"
          onClick={() => setActiveTab('tips')}
          className="flex items-center space-x-3 min-w-0 text-left cursor-pointer group"
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden border-2 border-white shadow-md ring-2 ring-orange-400/50 shrink-0 transition-transform group-hover:scale-105">
            <img
              src={appIconImg}
              alt="Simeon Fitness Crest"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-base sm:text-xl font-black font-brand-kinetic text-slate-900 tracking-tight leading-none whitespace-nowrap">
              SIMEON <span className="text-orange-600">FITNESS</span>
            </p>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block mt-1 whitespace-nowrap">
              Coach Simeon Performance
            </span>
          </div>
        </button>

        {/* Clean Utility Actions (no duplicated tab navigation) */}
        <div className="flex items-center space-x-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenShare}
            className="w-10 h-10 rounded-2xl bg-white/75 hover:bg-white text-slate-700 border border-white shadow-xs flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            title="Share app"
          >
            <Share2 className="w-4 h-4 text-orange-600" />
          </button>

          <button
            type="button"
            onClick={onOpenSignUp}
            className={`w-10 h-10 rounded-2xl overflow-hidden flex items-center justify-center font-black text-xs transition-all active:scale-95 cursor-pointer border shadow-xs ${
              memberProfile
                ? 'bg-orange-600 text-white border-orange-400'
                : 'bg-white/75 text-slate-700 border-white hover:bg-white'
            }`}
            title={memberProfile ? `Pass: ${memberProfile.name}` : 'Member Account'}
          >
            {memberProfile?.telegramPhotoUrl && /^https:\/\//i.test(memberProfile.telegramPhotoUrl) ? (
              <img
                src={memberProfile.telegramPhotoUrl}
                alt={memberProfile.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : memberProfile ? (
              memberProfile.name.charAt(0).toUpperCase()
            ) : (
              <User className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
