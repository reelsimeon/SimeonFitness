import { useEffect, useState } from 'react';
import { ExternalLink, Check, Copy } from 'lucide-react';

interface ContactItem {
  id: 'facebook' | 'tiktok' | 'telegram' | 'whatsapp';
  name: string;
  handle: string;
  url: string;
}

const DEFAULT_CONTACTS: ContactItem[] = [
  {
    id: 'facebook',
    name: 'Facebook',
    handle: '@facebooksimeon',
    url: 'https://facebook.com/facebooksimeon',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    handle: '@reelsimeon',
    url: 'https://tiktok.com/@reelsimeon',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    handle: '@simeonfitness',
    url: 'https://t.me/simeonfitness',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    handle: 'WhatsApp',
    url: 'https://wa.me/2349033333333',
  },
];

function ContactLogo({ id, className = 'w-5 h-5' }: { id: ContactItem['id']; className?: string }) {
  switch (id) {
    case 'facebook':
      return (
        <svg className={`${className} fill-current`} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg className={`${className} fill-current`} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg className={`${className} fill-current`} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.832.942z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg className={`${className} fill-current`} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20.52 3.48A11.86 11.86 0 0012.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.33-1.66a11.88 11.88 0 005.73 1.46h.01c6.55 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42zM12.07 21.79h-.01a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.75.98 1-3.66-.24-.38a9.86 9.86 0 01-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 6.99 2.9a9.83 9.83 0 012.9 7c0 5.45-4.44 9.89-9.89 9.89zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z" />
        </svg>
      );
  }
}

const BRAND_COLORS: Record<ContactItem['id'], string> = {
  facebook: 'bg-[#1877F2] text-white hover:bg-[#1465ce]',
  tiktok: 'bg-slate-950 text-white hover:bg-black',
  telegram: 'bg-[#229ED9] text-white hover:bg-[#1b8cc2]',
  whatsapp: 'bg-[#25D366] text-white hover:bg-[#1fb858]',
};

const LIGHT_COLORS: Record<ContactItem['id'], string> = {
  facebook: 'bg-[#1877F2]/12 text-[#1877F2] border-[#1877F2]/25 hover:bg-[#1877F2]/20',
  tiktok: 'bg-slate-900/10 text-slate-900 border-slate-900/20 hover:bg-slate-900/15',
  telegram: 'bg-[#229ED9]/12 text-[#229ED9] border-[#229ED9]/25 hover:bg-[#229ED9]/20',
  whatsapp: 'bg-[#25D366]/12 text-[#128C7E] border-[#25D366]/30 hover:bg-[#25D366]/20',
};

interface SocialContactBarProps {
  variant?: 'logo-strip' | 'floating' | 'embedded' | 'footer';
  theme?: 'light' | 'dark';
  className?: string;
  onToast?: (msg: string) => void;
}

export function SocialContactBar({
  variant = 'logo-strip',
  theme = 'light',
  className = '',
  onToast,
}: SocialContactBarProps) {
  const [contacts, setContacts] = useState<ContactItem[]>(DEFAULT_CONTACTS);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Load social contacts from backend configuration
  useEffect(() => {
    let active = true;
    fetch('/api/config/contacts')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.contacts)) return;
        const safe = data.contacts.filter(
          (c: unknown): c is ContactItem =>
            Boolean(c) &&
            typeof c === 'object' &&
            typeof (c as ContactItem).url === 'string' &&
            /^https:\/\//i.test((c as ContactItem).url) &&
            ['facebook', 'tiktok', 'telegram', 'whatsapp'].includes((c as ContactItem).id)
        );
        if (safe.length > 0) setContacts(safe);
      })
      .catch(() => {
        // Keep safe defaults silently
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = (key: string, text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    onToast?.(`Copied ${label} (${text})`);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  // Compact horizontal logo-only strip rendered BELOW the app
  if (variant === 'logo-strip' || variant === 'footer' || variant === 'floating') {
    return (
      <nav
        aria-label="Official social contacts"
        className={`flex flex-row items-center justify-center gap-3 py-2 px-3 ${className}`}
      >
        {contacts.map((c) => (
          <a
            key={c.id}
            href={c.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${c.name} (${c.handle})`}
            title={`${c.name}: ${c.handle}`}
            className={`w-10 h-10 rounded-full flex items-center justify-center shadow-sm transition-transform duration-150 hover:scale-110 active:scale-95 shrink-0 ${
              theme === 'dark' ? BRAND_COLORS[c.id] : `border ${LIGHT_COLORS[c.id]}`
            }`}
          >
            <ContactLogo id={c.id} className="w-[18px] h-[18px]" />
          </a>
        ))}
      </nav>
    );
  }

  // Compact embedded horizontal row (no huge email display)
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white/80 backdrop-blur-md px-4 py-3 flex flex-row items-center justify-between gap-3 ${className}`}
    >
      <div className="flex flex-row items-center gap-2.5 flex-wrap">
        {contacts.map((item) => {
          const isCopied = copiedKey === item.id;
          return (
            <div key={item.id} className="inline-flex items-center gap-1">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${item.name} (${item.handle})`}
                title={`${item.name}: ${item.handle}`}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-95 ${BRAND_COLORS[item.id]}`}
              >
                <ContactLogo id={item.id} className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => handleCopy(item.id, item.handle, item.name)}
                aria-label={`Copy ${item.name}`}
                title={`Copy ${item.handle}`}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                {isCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              </button>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="sr-only"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          );
        })}
      </div>
    </div>
  );
}
