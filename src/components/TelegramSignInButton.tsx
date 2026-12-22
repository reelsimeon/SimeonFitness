import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Send, ShieldCheck } from 'lucide-react';
import type { TelegramUserProfile } from '../types/telegramTypes';
import {
  authenticateWithMiniApp,
  authenticateWithWidgetPayload,
  fetchTelegramStatus,
  initTelegramMiniApp,
} from '../utils/telegramWebApp';

interface TelegramSignInButtonProps {
  onSuccess?: (user: TelegramUserProfile) => void;
  compact?: boolean;
  className?: string;
}

export const TelegramSignInButton: React.FC<TelegramSignInButtonProps> = ({
  onSuccess,
  compact = false,
  className = '',
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [botUsername, setBotUsername] = useState('SimeonfitnessappBot');
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [showWidget, setShowWidget] = useState(false);
  const widgetContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetchTelegramStatus().then((status) => {
      if (!active || !status) return;
      setBotUsername(status.botUsername || 'SimeonfitnessappBot');
      setConfigured(status.configured);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!showWidget || !widgetContainerRef.current || !configured) return;
    const container = widgetContainerRef.current;
    container.innerHTML = '';

    window.onSimeonTelegramAuth = async (userPayload: Record<string, unknown>) => {
      setLoading(true);
      setError(null);
      const res = await authenticateWithWidgetPayload(userPayload);
      setLoading(false);
      if (res.ok === true) {
        onSuccess?.(res.user);
      } else {
        setError(res.error);
      }
    };

    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.async = true;
    script.setAttribute('data-telegram-login', botUsername.replace(/^@/, ''));
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '12');
    script.setAttribute('data-request-access', 'write');
    script.setAttribute('data-onauth', 'onSimeonTelegramAuth(user)');
    container.appendChild(script);

    return () => {
      container.innerHTML = '';
      delete window.onSimeonTelegramAuth;
    };
  }, [showWidget, configured, botUsername, onSuccess]);

  const handleContinue = async () => {
    setError(null);
    setHint(null);

    const { insideMiniApp, initData } = initTelegramMiniApp();
    if (insideMiniApp && initData) {
      setLoading(true);
      const res = await authenticateWithMiniApp(initData);
      setLoading(false);
      if (res.ok === true) {
        onSuccess?.(res.user);
      } else {
        setError(res.error);
      }
      return;
    }

    if (configured === false) {
      setHint(
        `Connect TELEGRAM_BOT_TOKEN on the server to enable sign-in with @${botUsername}. No password or code is ever requested.`
      );
      return;
    }

    setShowWidget(true);
    setHint(
      `Approve sign-in via the Telegram widget below, or open @${botUsername} inside Telegram for automatic sign-in.`
    );
  };

  return (
    <div className={`space-y-2.5 ${className}`}>
      <button
        type="button"
        onClick={handleContinue}
        disabled={loading}
        className={`w-full min-h-[44px] flex items-center justify-center gap-2.5 rounded-2xl bg-[#229ED9] hover:bg-[#1e8ec3] active:scale-[0.99] text-white font-semibold shadow-md shadow-sky-900/25 transition disabled:opacity-60 cursor-pointer ${
          compact ? 'px-4 py-2.5 text-sm' : 'px-5 py-3 text-sm sm:text-base'
        }`}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Send className="w-4 h-4 -rotate-12" />
        )}
        <span>{loading ? 'Verifying with Telegram...' : 'Continue with Telegram'}</span>
      </button>

      {showWidget && configured && (
        <div
          ref={widgetContainerRef}
          className="flex justify-center pt-1 min-h-[44px] rounded-xl bg-slate-900/60 border border-slate-700/70 p-2"
        />
      )}

      {!compact && (
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Verified by Telegram — we never ask for your password or login code.</span>
        </p>
      )}

      {hint && (
        <div className="text-xs text-sky-200 bg-sky-950/60 border border-sky-500/30 rounded-xl px-3 py-2">
          {hint}
        </div>
      )}

      {error && (
        <div className="text-xs text-rose-200 bg-rose-950/60 border border-rose-500/30 rounded-xl px-3 py-2">
          {error}
        </div>
      )}
    </div>
  );
};
