/**
 * Coach Simeon's Authentic Nigerian Male Voice Engine
 * Uses server-side Gemini TTS (gemini-3.8-flash-lite-tts, deep male voice "Charon")
 * with explicit Nigerian male Lagos accent & loud, crisp projection.
 * Plays through a shared Web Audio API context unlocked synchronously on user gesture
 * with gentle compression + gain boost so the coach voice stays loud and audible on mobile & desktop,
 * with automatic fallback to HTMLAudioElement and the browser's best Nigerian/African male voice.
 */

export const DEFAULT_NIGERIAN_MALE_STYLE =
  'Speak loudly, clearly, and confidently with an authentic Nigerian male English accent from Lagos, West Africa. Deep, warm, resonant male chest voice of an energizing Nigerian fitness coach. Crisp articulation, strong projection, natural Nigerian cadence and warmth.';

const TTS_CACHE_LIMIT = 40;
const ttsArrayBufferCache = new Map<string, { buffer: ArrayBuffer; mimeType: string }>();

let sharedAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeAbortController: AbortController | null = null;
let playbackToken = 0;
let cachedFallbackMaleVoice: SpeechSynthesisVoice | null = null;

function rememberAudioBuffer(cacheKey: string, entry: { buffer: ArrayBuffer; mimeType: string }) {
  if (ttsArrayBufferCache.size >= TTS_CACHE_LIMIT) {
    const oldestKey = ttsArrayBufferCache.keys().next().value;
    if (oldestKey) ttsArrayBufferCache.delete(oldestKey);
  }
  ttsArrayBufferCache.set(cacheKey, entry);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function getOrUnlockAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Call synchronously inside a click/tap handler if you want to unlock mobile audio early.
 */
export function unlockNigerianAudio(): void {
  const ctx = getOrUnlockAudioContext();
  if (!ctx) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // non-fatal
  }
}

const FEMALE_VOICE_HINTS = [
  'female',
  'zira',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'tessa',
  'hazel',
  'susan',
  'heera',
  'veena',
  'libby',
  'sonia',
  'aria',
  'jenny',
  'natasha',
  'fiona',
  'catherine',
  'allison',
  'ava',
  'emma',
  'ezinne',
  'neerja',
  'serena',
  'kate',
];

function isLikelyFemale(name: string): boolean {
  const lower = name.toLowerCase();
  return FEMALE_VOICE_HINTS.some((hint) => lower.includes(hint));
}

export function getNigerianMaleVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;

  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  if (cachedFallbackMaleVoice) return cachedFallbackMaleVoice;

  // 1. Direct Nigerian English male voices (e.g. Microsoft Abeo Online en-NG)
  const ngMale = voices.find((v) => {
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    const isNg =
      lang.includes('en-ng') ||
      lang.includes('en_ng') ||
      name.includes('nigeria') ||
      name.includes('abeo');
    return isNg && !isLikelyFemale(name);
  });
  if (ngMale) {
    cachedFallbackMaleVoice = ngMale;
    return ngMale;
  }

  // 2. Other African English male voices (Ghana, Kenya, South Africa, Tanzania)
  const africanMale = voices.find((v) => {
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    const isAfrican =
      lang.includes('en-gh') ||
      lang.includes('en-ke') ||
      lang.includes('en-za') ||
      lang.includes('en-tz') ||
      name.includes('africa');
    return isAfrican && !isLikelyFemale(name);
  });
  if (africanMale) {
    cachedFallbackMaleVoice = africanMale;
    return africanMale;
  }

  // 3. Deep resonant English male voice fallback
  const maleKeywords = [
    'abeo',
    'charon',
    'fenrir',
    'male',
    'david',
    'guy',
    'george',
    'daniel',
    'oliver',
    'aaron',
    'arthur',
    'ryan',
    'james',
    'brian',
    'mark',
    'thomas',
    'luke',
    'eric',
    'christopher',
  ];
  const deepMaleVoice = voices.find(
    (v) =>
      v.lang.toLowerCase().startsWith('en') &&
      maleKeywords.some((k) => v.name.toLowerCase().includes(k)) &&
      !isLikelyFemale(v.name)
  );
  if (deepMaleVoice) {
    cachedFallbackMaleVoice = deepMaleVoice;
    return deepMaleVoice;
  }

  // 4. Any non-female English voice
  const anyMaleEnglish = voices.find(
    (v) => v.lang.toLowerCase().startsWith('en') && !isLikelyFemale(v.name)
  );
  if (anyMaleEnglish) {
    cachedFallbackMaleVoice = anyMaleEnglish;
    return anyMaleEnglish;
  }

  return voices.find((v) => v.lang.toLowerCase().startsWith('en')) || voices[0] || null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedFallbackMaleVoice = null;
    getNigerianMaleVoice();
  };
}

function speakFallbackBrowserVoice(
  speechText: string,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
    volumeMultiplier?: number;
  },
  token?: number
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return false;
  }
  if (token !== undefined && token !== playbackToken) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(speechText);
    const voice = getNigerianMaleVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang || 'en-NG';
    } else {
      utterance.lang = 'en-NG';
    }
    // Deep, warm, clearly audible Nigerian male coach delivery
    utterance.pitch = 0.84;
    utterance.rate = 0.94;
    utterance.volume = Math.max(0.85, Math.min(1, options?.volumeMultiplier ?? 1));

    if (options?.onStart) utterance.onstart = options.onStart;
    if (options?.onEnd) {
      utterance.onend = options.onEnd;
      utterance.onerror = options.onEnd;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch (err) {
    console.warn('Browser voice fallback error:', err);
    options?.onEnd?.();
    return false;
  }
}

async function playWithWebAudio(
  rawBuffer: ArrayBuffer,
  token: number,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
    volumeMultiplier?: number;
  }
): Promise<boolean> {
  const ctx = getOrUnlockAudioContext();
  if (!ctx || token !== playbackToken) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Clone buffer because decodeAudioData detaches its input ArrayBuffer
    const decoded = await ctx.decodeAudioData(rawBuffer.slice(0));
    if (token !== playbackToken) return false;

    const source = ctx.createBufferSource();
    source.buffer = decoded;

    // Gentle broadcast compressor + audible gain boost so voice cuts clearly over speakers/phones
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-20, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.005, ctx.currentTime);
    compressor.release.setValueAtTime(0.15, ctx.currentTime);

    const gainNode = ctx.createGain();
    const vol = Math.max(0, Math.min(1, options?.volumeMultiplier ?? 1));
    // Boost clean output up to 1.45x (limiter/compressor protects against distortion)
    gainNode.gain.setValueAtTime(vol === 0 ? 0 : Math.min(1.5, Math.max(1.0, vol * 1.45)), ctx.currentTime);

    source.connect(compressor);
    compressor.connect(gainNode);
    gainNode.connect(ctx.destination);

    activeBufferSource = source;
    return await new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (activeBufferSource === source) activeBufferSource = null;
        if (ok && token === playbackToken) {
          options?.onEnd?.();
        }
        resolve(ok);
      };
      source.onended = () => done(true);
      if (token === playbackToken) options?.onStart?.();
      source.start(0);
    });
  } catch (err) {
    console.warn('Web Audio playback failed, falling back to Audio element:', err);
    return false;
  }
}

function playWithAudioElement(
  rawBuffer: ArrayBuffer,
  mimeType: string,
  token: number,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
    volumeMultiplier?: number;
  }
): Promise<boolean> {
  return new Promise((resolve) => {
    if (token !== playbackToken) {
      resolve(false);
      return;
    }

    let url = '';
    try {
      const blob = new Blob([rawBuffer], { type: mimeType || 'audio/wav' });
      url = URL.createObjectURL(blob);
    } catch {
      resolve(false);
      return;
    }

    const audio = new Audio(url);
    audio.volume = Math.max(0.85, Math.min(1, options?.volumeMultiplier ?? 1));
    audio.preload = 'auto';
    activeAudioEl = audio;

    let settled = false;
    const cleanup = (ok: boolean, triggerEnd: boolean) => {
      if (settled) return;
      settled = true;
      if (activeAudioEl === audio) activeAudioEl = null;
      audio.onended = null;
      audio.onerror = null;
      audio.onplay = null;
      try {
        URL.revokeObjectURL(url);
      } catch {}
      if (triggerEnd && token === playbackToken) {
        options?.onEnd?.();
      }
      resolve(ok);
    };

    audio.onplay = () => {
      if (token === playbackToken) options?.onStart?.();
    };
    audio.onended = () => cleanup(true, true);
    audio.onerror = () => cleanup(false, false);

    audio.play().catch(() => cleanup(false, false));
  });
}

async function playBufferAudibly(
  entry: { buffer: ArrayBuffer; mimeType: string },
  token: number,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
    volumeMultiplier?: number;
  }
): Promise<boolean> {
  const playedWebAudio = await playWithWebAudio(entry.buffer, token, options);
  if (playedWebAudio) return true;
  if (token !== playbackToken) return false;
  return playWithAudioElement(entry.buffer, entry.mimeType, token, options);
}

/**
 * Stops any active Gemini TTS playback, pending fetch, and browser speech synthesis.
 */
export function stopNigerianSpeech() {
  playbackToken++;
  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {}
    activeAbortController = null;
  }
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {}
    activeBufferSource = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {}
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

/**
 * Speaks text loudly and clearly using Coach Simeon's authentic Nigerian male voice ("Charon"),
 * falling back seamlessly to the browser's best Nigerian/African male voice if offline.
 */
export function speakWithNigerianVoice(
  text: string,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
    addNaijaInflection?: boolean;
    volumeMultiplier?: number;
    voice?: 'Charon' | 'Fenrir' | 'Puck';
    style?: string;
  }
): boolean {
  if (typeof window === 'undefined') return false;
  const cleaned = (text || '').trim();
  if (!cleaned) return false;

  // Unlock AudioContext synchronously inside user gesture BEFORE async fetch()
  unlockNigerianAudio();

  // Cancel any prior audio so voices never overlap
  stopNigerianSpeech();
  const currentToken = playbackToken;

  let speechText = cleaned;
  if (options?.addNaijaInflection && !speechText.toLowerCase().includes('oya')) {
    speechText = `Oya! ${speechText}`;
  }

  // Keep request within TTS API size limit
  const requestText = speechText.length > 680 ? `${speechText.slice(0, 677)}...` : speechText;
  const voice = options?.voice || 'Charon';
  const style = options?.style || DEFAULT_NIGERIAN_MALE_STYLE;
  const cacheKey = `${voice}|${style}|${requestText}`;

  const cachedEntry = ttsArrayBufferCache.get(cacheKey);
  if (cachedEntry) {
    void playBufferAudibly(cachedEntry, currentToken, options).then((played) => {
      if (!played && currentToken === playbackToken) {
        speakFallbackBrowserVoice(requestText, options, currentToken);
      }
    });
    return true;
  }

  const controller = new AbortController();
  activeAbortController = controller;
  const timeoutId = window.setTimeout(() => controller.abort(), 11000);

  void fetch('/api/ai/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: requestText,
      voice,
      style,
    }),
    signal: controller.signal,
  })
    .then(async (res) => {
      window.clearTimeout(timeoutId);
      if (activeAbortController === controller) activeAbortController = null;
      if (!res.ok) {
        throw new Error(`TTS HTTP ${res.status}`);
      }
      const data = await res.json();
      if (!data?.audioBase64) {
        throw new Error('TTS returned empty audio');
      }
      const entry = {
        buffer: base64ToArrayBuffer(data.audioBase64),
        mimeType: data.mimeType || 'audio/wav',
      };
      rememberAudioBuffer(cacheKey, entry);

      if (currentToken !== playbackToken) return;
      const played = await playBufferAudibly(entry, currentToken, options);
      if (!played && currentToken === playbackToken) {
        speakFallbackBrowserVoice(requestText, options, currentToken);
      }
    })
    .catch(() => {
      window.clearTimeout(timeoutId);
      if (activeAbortController === controller) activeAbortController = null;
      if (currentToken === playbackToken) {
        speakFallbackBrowserVoice(requestText, options, currentToken);
      }
    });

  return true;
}
