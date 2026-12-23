import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  ExperienceLevel,
  FitnessGoal,
  TelegramAdminAnnouncement,
  TelegramDailyTip,
  TelegramDeliveryLog,
  TelegramDeliveryStats,
  TelegramDemoAsset,
  TelegramPreferences,
  TelegramTipCategory,
  TelegramUserProfile,
  TelegramWorkoutProgress,
} from '../types/telegramTypes.js';

interface AdminCredential {
  salt: string;
  hash: string;
  createdAt: string;
}

interface TelegramDbSchema {
  version: number;
  users: Record<string, TelegramUserProfile>;
  tips: TelegramDailyTip[];
  announcements: TelegramAdminAnnouncement[];
  deliveryLogs: TelegramDeliveryLog[];
  uploadedDemos: TelegramDemoAsset[];
  adminCredential: AdminCredential | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'telegram_db.json');
const MAX_DELIVERY_LOGS = 500;

export const ALL_TIP_CATEGORIES: TelegramTipCategory[] = [
  'morning_workout',
  'afternoon_tip',
  'evening_stretch',
  'hydration_reminder',
  'nutrition_suggestion',
  'motivation',
  'rest_recovery',
  'personalized_exercise',
];

export const BUILTIN_COACH_SIMEON_DEMOS: TelegramDemoAsset[] = [
  {
    id: 'builtin_morning_stretch',
    label: 'Coach Simeon — Morning Mobility Stretch',
    url: '/assets/gifs/morning_stretch.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_jumping_jacks',
    label: 'Coach Simeon — Jumping Jacks Cardio',
    url: '/assets/gifs/jumping_jacks.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_goblet_squat',
    label: 'Coach Simeon — Dumbbell Goblet Squat',
    url: '/assets/gifs/goblet_squat.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_shoulder_press',
    label: 'Coach Simeon — Overhead Shoulder Press',
    url: '/assets/gifs/shoulder_press.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_bent_over_row',
    label: 'Coach Simeon — Bent-Over Dumbbell Row',
    url: '/assets/gifs/bent_over_row.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_bicep_curl',
    label: 'Coach Simeon — Alternating Bicep Curl',
    url: '/assets/gifs/bicep_curl.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_reverse_lunge',
    label: 'Coach Simeon — Reverse Lunges',
    url: '/assets/gifs/reverse_lunge.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_mountain_climber',
    label: 'Coach Simeon — Mountain Climbers',
    url: '/assets/gifs/mountain_climber.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_abs_plank_taps',
    label: 'Coach Simeon — Plank Shoulder Taps',
    url: '/assets/gifs/abs_plank_taps.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_shadow_box',
    label: 'Coach Simeon — Shadow Boxing Burner',
    url: '/assets/gifs/shadow_box.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_evening_stretch',
    label: 'Coach Simeon — Evening Unwind Stretch',
    url: '/assets/gifs/evening_stretch.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_hydration_tip',
    label: 'Coach Simeon — Daily Hydration Reminder',
    url: '/assets/gifs/hydration_tip.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_box_breathing',
    label: 'Coach Simeon — Box Breathing Recovery',
    url: '/assets/gifs/box_breathing.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_pushup',
    label: 'Coach Simeon — Controlled Push-Up',
    url: '/assets/aistudio/5E4FC7D6-C4DA-4EE9-9EA3-1DABDDC35C6F_b81e13c4.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'builtin_tempo_squat',
    label: 'Coach Simeon — Tempo Bodyweight Squat',
    url: '/assets/aistudio/F6B2B366-87D3-415E-A75F-0F4EC9213FC7_43cd6dd6.gif',
    mediaType: 'gif',
    source: 'builtin',
    mimeType: 'image/gif',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

function buildSeedTips(): TelegramDailyTip[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tip_seed_morning_workout',
      title: 'Morning Mobility & Wake-Up Flow',
      category: 'morning_workout',
      message:
        'Rise and move with Coach Simeon! Start your morning with 60 seconds of shoulder rolls, thoracic twists, and gentle hip openers before checking your phone. Then knock out 3 rounds of 12 tempo squats to switch on circulation and focus.',
      coachingCue: 'Keep your chest tall, exhale on every reach, and move at a smooth unhurried tempo.',
      durationLabel: '8 mins',
      mediaUrl: '/assets/gifs/morning_stretch.gif',
      mediaType: 'gif',
      targetGoals: ['mobility', 'general_fitness', 'fat_loss', 'endurance'],
      targetLevels: ['beginner', 'intermediate', 'advanced'],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tip_seed_afternoon_tip',
      title: 'Midday Energy Reset: Posture & Core',
      category: 'afternoon_tip',
      message:
        'Sitting through the afternoon drains energy fast. Stand up for 3 minutes, perform 2 sets of 10 alternating plank shoulder taps or crisp shadow boxing jabs, and pull your shoulder blades back to reset your posture.',
      coachingCue: 'Brace your abs like a belt and keep hips square with zero rocking side to side.',
      durationLabel: '3 mins',
      mediaUrl: '/assets/gifs/abs_plank_taps.gif',
      mediaType: 'gif',
      targetGoals: ['fat_loss', 'general_fitness', 'strength', 'mobility'],
      targetLevels: ['beginner', 'intermediate', 'advanced'],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tip_seed_evening_stretch',
      title: 'Evening Unwind & Sleep-Ready Stretch',
      category: 'evening_stretch',
      message:
        'Help your muscles recover tonight. Hold a gentle hamstring fold, hip flexor stretch, and chest opener for 45 seconds per side. Slow breathing signals your nervous system to drop stress and sleep deeper.',
      coachingCue: 'Never bounce into a stretch—sink slightly deeper on each slow exhale.',
      durationLabel: '6 mins',
      mediaUrl: '/assets/gifs/evening_stretch.gif',
      mediaType: 'gif',
      targetGoals: ['mobility', 'general_fitness', 'muscle_gain', 'strength'],
      targetLevels: ['beginner', 'intermediate', 'advanced'],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tip_seed_hydration',
      title: 'Hydration Checkpoint: Fuel Every Rep',
      category: 'hydration_reminder',
      message:
        'Even 2% dehydration cuts workout strength and sharp focus. Drink 2 full glasses of cool water right now—and aim for 1 glass before every meal plus steady sips during training. Add a pinch of sea salt after sweaty sessions.',
      coachingCue: 'Track each glass inside the Simeon Fitness app to keep your daily hydration ring full.',
      durationLabel: '1 min habit',
      mediaUrl: '/assets/gifs/hydration_tip.gif',
      mediaType: 'gif',
      targetGoals: ['fat_loss', 'muscle_gain', 'strength', 'endurance', 'mobility', 'general_fitness'],
      targetLevels: ['beginner', 'intermediate', 'advanced'],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tip_seed_nutrition',
      title: 'Smart Plate Rule: Protein, Fiber & Balance',
      category: 'nutrition_suggestion',
      message:
        'Build your next meal around a palm-sized portion of lean protein (grilled chicken, fish, eggs, or beans), colorful vegetables, and a controlled serving of clean energy carbs like sweet potato, plantain, or brown rice.',
      coachingCue: 'Prep your next meal right after training so you stay consistent without guessing.',
      durationLabel: 'Daily fuel',
      mediaUrl: '/assets/gifs/goblet_squat.gif',
      mediaType: 'gif',
      targetGoals: ['muscle_gain', 'fat_loss', 'strength', 'general_fitness'],
      targetLevels: ['beginner', 'intermediate', 'advanced'],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tip_seed_motivation',
      title: 'Consistency Beats Perfection Every Time',
      category: 'motivation',
      message:
        'You do not need a perfect 90-minute session today. Show up for 15 focused minutes with Coach Simeon—stack your win, protect your streak, and prove to yourself that discipline never takes a day off.',
      coachingCue: 'Start with just 2 rounds of shadow boxing or jumping jacks to build instant momentum.',
      durationLabel: '5 mins',
      mediaUrl: '/assets/gifs/shadow_box.gif',
      mediaType: 'gif',
      targetGoals: ['fat_loss', 'endurance', 'general_fitness', 'strength'],
      targetLevels: ['beginner', 'intermediate', 'advanced'],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tip_seed_rest_recovery',
      title: 'Active Recovery: Box Breathing Reset',
      category: 'rest_recovery',
      message:
        'Muscles grow during recovery, not just during lifting. Try 4 rounds of box breathing today: inhale 4 seconds, hold 4 seconds, exhale 4 seconds, hold 4 seconds. Pair it with a calm 15-minute walk.',
      coachingCue: 'Relax your jaw and drop your shoulders away from your ears throughout every breath.',
      durationLabel: '4 mins',
      mediaUrl: '/assets/gifs/box_breathing.gif',
      mediaType: 'gif',
      targetGoals: ['mobility', 'strength', 'muscle_gain', 'endurance', 'general_fitness'],
      targetLevels: ['beginner', 'intermediate', 'advanced'],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tip_seed_personalized',
      title: 'Strength Builder: Bent-Over Row & Press',
      category: 'personalized_exercise',
      message:
        'Today’s Coach Simeon focus builds strong posture and upper-body power. Complete 3–4 sets of 10–12 bent-over dumbbell rows paired with 10 controlled overhead presses. Rest 60 seconds between rounds.',
      coachingCue: 'Drive elbows toward your hips on rows and squeeze your upper back for one full second.',
      durationLabel: '15 mins',
      mediaUrl: '/assets/gifs/bent_over_row.gif',
      mediaType: 'gif',
      targetGoals: ['muscle_gain', 'strength', 'fat_loss'],
      targetLevels: ['intermediate', 'advanced'],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createEmptyDb(): TelegramDbSchema {
  return {
    version: 1,
    users: {},
    tips: buildSeedTips(),
    announcements: [],
    deliveryLogs: [],
    uploadedDemos: [],
    adminCredential: null,
  };
}

let cachedDb: TelegramDbSchema | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function ensureLoaded(): TelegramDbSchema {
  if (cachedDb) return cachedDb;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<TelegramDbSchema>;
      cachedDb = {
        version: 1,
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
        tips: Array.isArray(parsed.tips) && parsed.tips.length > 0 ? parsed.tips : buildSeedTips(),
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
        deliveryLogs: Array.isArray(parsed.deliveryLogs) ? parsed.deliveryLogs : [],
        uploadedDemos: Array.isArray(parsed.uploadedDemos) ? parsed.uploadedDemos : [],
        adminCredential: parsed.adminCredential ?? null,
      };
      return cachedDb;
    }
  } catch (err) {
    console.error('[TelegramDB] Failed reading telegram_db.json, initializing fresh store:', err);
  }
  cachedDb = createEmptyDb();
  persistSync(cachedDb);
  return cachedDb;
}

function persistSync(data: TelegramDbSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

function schedulePersist(): Promise<void> {
  const snapshot = JSON.stringify(ensureLoaded(), null, 2);
  writeQueue = writeQueue
    .then(async () => {
      if (!fs.existsSync(DATA_DIR)) {
        await fs.promises.mkdir(DATA_DIR, { recursive: true });
      }
      const tmpPath = `${DB_PATH}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`;
      await fs.promises.writeFile(tmpPath, snapshot, 'utf-8');
      await fs.promises.rename(tmpPath, DB_PATH);
    })
    .catch((err) => {
      console.error('[TelegramDB] Atomic write failed:', err);
    });
  return writeQueue;
}

export function getDefaultPreferences(): TelegramPreferences {
  return {
    optedIn: false,
    paused: false,
    notificationTime: '07:00',
    timezone: 'Africa/Lagos',
    fitnessGoal: 'general_fitness',
    experienceLevel: 'beginner',
    categories: [...ALL_TIP_CATEGORIES],
  };
}

export function getDefaultProgress(): TelegramWorkoutProgress {
  return {
    completedWorkouts: 0,
    streakDays: 0,
    totalMinutes: 0,
    hydrationGlasses: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function upsertTelegramUser(input: {
  telegramId: string;
  firstName: string;
  lastName?: string;
  username?: string;
  photoUrl?: string;
  languageCode?: string;
  markBotStarted?: boolean;
  authMethod?: 'mini_app' | 'widget' | 'bot_start';
  email?: string;
}): TelegramUserProfile {
  const db = ensureLoaded();
  const id = String(input.telegramId).trim();
  const now = new Date().toISOString();
  const safePhoto =
    input.photoUrl && /^https:\/\//i.test(input.photoUrl) ? input.photoUrl : undefined;
  const cleanEmail =
    typeof input.email === 'string' && input.email.trim()
      ? input.email.trim().toLowerCase().slice(0, 160)
      : undefined;
  const existing = db.users[id];

  if (existing) {
    existing.firstName = input.firstName || existing.firstName;
    if (input.lastName !== undefined) existing.lastName = input.lastName || undefined;
    if (input.username !== undefined) existing.username = input.username || undefined;
    if (safePhoto) existing.photoUrl = safePhoto;
    if (input.languageCode !== undefined) existing.languageCode = input.languageCode || undefined;
    if (cleanEmail) existing.email = cleanEmail;
    if (input.authMethod) existing.lastAuthMethod = input.authMethod;
    if (input.markBotStarted) {
      existing.botStarted = true;
      existing.botStartedAt = existing.botStartedAt || now;
      existing.botBlocked = false;
      existing.botBlockedAt = undefined;
    }
    if (input.authMethod === 'mini_app' || input.authMethod === 'widget') {
      existing.loginCount = (existing.loginCount || 1) + 1;
    } else if (!existing.loginCount) {
      existing.loginCount = 1;
    }
    existing.lastLoginAt = now;
    void schedulePersist();
    return { ...existing };
  }

  const created: TelegramUserProfile = {
    telegramId: id,
    firstName: input.firstName || 'Athlete',
    lastName: input.lastName || undefined,
    username: input.username || undefined,
    photoUrl: safePhoto,
    languageCode: input.languageCode || undefined,
    email: cleanEmail,
    loginCount: 1,
    lastAuthMethod: input.authMethod || (input.markBotStarted ? 'bot_start' : 'mini_app'),
    totalEmailsSent: 0,
    botStarted: Boolean(input.markBotStarted),
    botStartedAt: input.markBotStarted ? now : undefined,
    botBlocked: false,
    subscriptionStatus: 'free',
    preferences: getDefaultPreferences(),
    progress: getDefaultProgress(),
    totalMessagesSent: 0,
    createdAt: now,
    lastLoginAt: now,
  };
  db.users[id] = created;
  void schedulePersist();
  return { ...created };
}

export function getTelegramUser(telegramId: string): TelegramUserProfile | null {
  const db = ensureLoaded();
  const user = db.users[String(telegramId).trim()];
  return user ? { ...user } : null;
}

export function listTelegramUsers(): TelegramUserProfile[] {
  const db = ensureLoaded();
  return Object.values(db.users).sort(
    (a, b) => new Date(b.lastLoginAt).getTime() - new Date(a.lastLoginAt).getTime()
  );
}

export function updateTelegramUserPreferences(
  telegramId: string,
  patch: Partial<TelegramPreferences>
): TelegramUserProfile | null {
  const db = ensureLoaded();
  const user = db.users[String(telegramId).trim()];
  if (!user) return null;
  user.preferences = {
    ...user.preferences,
    ...patch,
  };
  void schedulePersist();
  return { ...user };
}

export function updateTelegramUserProgress(
  telegramId: string,
  patch: Partial<TelegramWorkoutProgress>
): TelegramUserProfile | null {
  const db = ensureLoaded();
  const user = db.users[String(telegramId).trim()];
  if (!user) return null;
  user.progress = {
    ...user.progress,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  void schedulePersist();
  return { ...user };
}

export function adminUpdateTelegramUser(
  telegramId: string,
  patch: {
    subscriptionStatus?: TelegramUserProfile['subscriptionStatus'];
    subscriptionExpiresAt?: string | null;
    optedIn?: boolean;
    paused?: boolean;
    botBlocked?: boolean;
    adminNotes?: string;
  }
): TelegramUserProfile | null {
  const db = ensureLoaded();
  const user = db.users[String(telegramId).trim()];
  if (!user) return null;
  if (patch.subscriptionStatus !== undefined) {
    user.subscriptionStatus = patch.subscriptionStatus;
  }
  if (patch.subscriptionExpiresAt !== undefined) {
    user.subscriptionExpiresAt = patch.subscriptionExpiresAt || undefined;
  }
  if (patch.optedIn !== undefined) {
    user.preferences.optedIn = patch.optedIn;
  }
  if (patch.paused !== undefined) {
    user.preferences.paused = patch.paused;
  }
  if (patch.botBlocked !== undefined) {
    user.botBlocked = patch.botBlocked;
    if (patch.botBlocked) {
      user.botBlockedAt = new Date().toISOString();
      user.preferences.optedIn = false;
    } else {
      user.botBlockedAt = undefined;
    }
  }
  if (patch.adminNotes !== undefined) {
    user.adminNotes = patch.adminNotes;
  }
  void schedulePersist();
  return { ...user };
}

export function markUserBotBlocked(telegramId: string): void {
  const db = ensureLoaded();
  const user = db.users[String(telegramId).trim()];
  if (!user) return;
  user.botBlocked = true;
  user.botBlockedAt = new Date().toISOString();
  user.preferences.optedIn = false;
  void schedulePersist();
}

export function updateTelegramUserEmail(
  telegramId: string,
  email: string | null
): TelegramUserProfile | null {
  const db = ensureLoaded();
  const user = db.users[String(telegramId).trim()];
  if (!user) return null;
  user.email = email && email.trim() ? email.trim().toLowerCase().slice(0, 160) : undefined;
  void schedulePersist();
  return { ...user };
}

export function markUserEmailSent(telegramId: string): void {
  const db = ensureLoaded();
  const user = db.users[String(telegramId).trim()];
  if (!user) return;
  user.totalEmailsSent = (user.totalEmailsSent || 0) + 1;
  user.lastEmailSentAt = new Date().toISOString();
  void schedulePersist();
}

export function markUserMessageSent(
  telegramId: string,
  opts: { localDate?: string; tipId?: string } = {}
): void {
  const db = ensureLoaded();
  const user = db.users[String(telegramId).trim()];
  if (!user) return;
  user.totalMessagesSent += 1;
  if (opts.localDate) user.lastSentLocalDate = opts.localDate;
  if (opts.tipId) user.lastTipIdSent = opts.tipId;
  void schedulePersist();
}

export function listTips(): TelegramDailyTip[] {
  const db = ensureLoaded();
  return [...db.tips].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getTipById(id: string): TelegramDailyTip | null {
  const db = ensureLoaded();
  return db.tips.find((t) => t.id === id) ?? null;
}

export function pickPersonalizedTip(
  user: TelegramUserProfile,
  excludeTipId?: string
): TelegramDailyTip | null {
  const activeTips = ensureLoaded().tips.filter((t) => t.status === 'active' || t.status === 'sent');
  if (activeTips.length === 0) return null;

  const allowedCategories =
    user.preferences.categories && user.preferences.categories.length > 0
      ? user.preferences.categories
      : ALL_TIP_CATEGORIES;

  const scored = activeTips.map((tip) => {
    let score = 0;
    if (allowedCategories.includes(tip.category)) score += 10;
    if (tip.targetGoals.includes(user.preferences.fitnessGoal as FitnessGoal)) score += 5;
    if (tip.targetLevels.includes(user.preferences.experienceLevel as ExperienceLevel)) score += 4;
    if (excludeTipId && tip.id === excludeTipId) score -= 8;
    // Slight day-based rotation to keep variety predictable without randomness bugs
    const daySeed = Math.floor(Date.now() / 86_400_000);
    const idHash = tip.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    score += ((daySeed + idHash) % 5) * 0.5;
    return { tip, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.tip ?? null;
}

export function createTip(
  input: Omit<TelegramDailyTip, 'id' | 'createdAt' | 'updatedAt'>
): TelegramDailyTip {
  const db = ensureLoaded();
  const now = new Date().toISOString();
  const tip: TelegramDailyTip = {
    ...input,
    id: `tip_${crypto.randomUUID()}`,
    createdAt: now,
    updatedAt: now,
  };
  db.tips.unshift(tip);
  void schedulePersist();
  return tip;
}

export function updateTip(
  id: string,
  patch: Partial<Omit<TelegramDailyTip, 'id' | 'createdAt'>>
): TelegramDailyTip | null {
  const db = ensureLoaded();
  const idx = db.tips.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  const updated: TelegramDailyTip = {
    ...db.tips[idx],
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  };
  db.tips[idx] = updated;
  void schedulePersist();
  return updated;
}

export function deleteTip(id: string): boolean {
  const db = ensureLoaded();
  const before = db.tips.length;
  db.tips = db.tips.filter((t) => t.id !== id);
  if (db.tips.length === before) return false;
  void schedulePersist();
  return true;
}

export function listAnnouncements(): TelegramAdminAnnouncement[] {
  const db = ensureLoaded();
  return [...db.announcements].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function createAnnouncement(
  input: Omit<TelegramAdminAnnouncement, 'id' | 'createdAt'>
): TelegramAdminAnnouncement {
  const db = ensureLoaded();
  const announcement: TelegramAdminAnnouncement = {
    ...input,
    id: `ann_${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
  };
  db.announcements.unshift(announcement);
  void schedulePersist();
  return announcement;
}

export function updateAnnouncement(
  id: string,
  patch: Partial<Omit<TelegramAdminAnnouncement, 'id' | 'createdAt'>>
): TelegramAdminAnnouncement | null {
  const db = ensureLoaded();
  const idx = db.announcements.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  db.announcements[idx] = { ...db.announcements[idx], ...patch, id };
  void schedulePersist();
  return db.announcements[idx];
}

export function appendDeliveryLog(
  entry: Omit<TelegramDeliveryLog, 'id' | 'createdAt'>
): TelegramDeliveryLog {
  const db = ensureLoaded();
  const log: TelegramDeliveryLog = {
    ...entry,
    id: `log_${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
  };
  db.deliveryLogs.unshift(log);
  if (db.deliveryLogs.length > MAX_DELIVERY_LOGS) {
    db.deliveryLogs.length = MAX_DELIVERY_LOGS;
  }
  void schedulePersist();
  return log;
}

export function listDeliveryLogs(limit = 100): TelegramDeliveryLog[] {
  const db = ensureLoaded();
  return db.deliveryLogs.slice(0, Math.min(Math.max(limit, 1), MAX_DELIVERY_LOGS));
}

export function getDeliveryStats(): TelegramDeliveryStats {
  const db = ensureLoaded();
  const users = Object.values(db.users);
  const now = Date.now();
  const last24h = now - 86_400_000;

  let optedInUsers = 0;
  let botStartedUsers = 0;
  let blockedUsers = 0;
  let expiredSubscriptions = 0;
  let emailUsersCount = 0;
  let totalLogins = 0;
  let totalEmailsSent = 0;

  for (const u of users) {
    if (u.botStarted) botStartedUsers += 1;
    if (u.botBlocked) blockedUsers += 1;
    if (u.preferences.optedIn && !u.preferences.paused && !u.botBlocked) optedInUsers += 1;
    if (u.email && u.email.includes('@')) emailUsersCount += 1;
    totalLogins += u.loginCount || 1;
    totalEmailsSent += u.totalEmailsSent || 0;
    const isExpiredStatus = u.subscriptionStatus === 'expired';
    const isPastExpiry = Boolean(
      u.subscriptionExpiresAt && new Date(u.subscriptionExpiresAt).getTime() < now
    );
    if (isExpiredStatus || isPastExpiry) expiredSubscriptions += 1;
  }

  let deliveredCount = 0;
  let failedCount = 0;
  let rateLimitedCount = 0;
  let blockedDeliveryCount = 0;
  let last24hDelivered = 0;

  for (const l of db.deliveryLogs) {
    if (l.status === 'delivered') {
      deliveredCount += 1;
      if (new Date(l.createdAt).getTime() >= last24h) last24hDelivered += 1;
    } else if (l.status === 'blocked') {
      blockedDeliveryCount += 1;
    } else if (l.status === 'rate_limited') {
      rateLimitedCount += 1;
    } else if (l.status === 'failed') {
      failedCount += 1;
    }
  }

  const totalAttempts = deliveredCount + failedCount + rateLimitedCount + blockedDeliveryCount;
  const deliveryRate = totalAttempts > 0 ? Math.round((deliveredCount / totalAttempts) * 100) : 0;

  return {
    totalUsers: users.length,
    optedInUsers,
    botStartedUsers,
    blockedUsers,
    expiredSubscriptions,
    emailUsersCount,
    totalLogins,
    totalEmailsSent,
    totalAttempts,
    deliveredCount,
    failedCount,
    rateLimitedCount,
    blockedDeliveryCount,
    deliveryRate,
    last24hDelivered,
  };
}

export function listAllDemoAssets(): TelegramDemoAsset[] {
  const db = ensureLoaded();
  return [...db.uploadedDemos, ...BUILTIN_COACH_SIMEON_DEMOS];
}

export function addUploadedDemo(asset: TelegramDemoAsset): TelegramDemoAsset {
  const db = ensureLoaded();
  db.uploadedDemos.unshift(asset);
  void schedulePersist();
  return asset;
}

export function getAdminCredential(): AdminCredential | null {
  return ensureLoaded().adminCredential;
}

export function setAdminCredentialOnce(cred: AdminCredential): boolean {
  const db = ensureLoaded();
  if (db.adminCredential) return false;
  db.adminCredential = cred;
  persistSync(db);
  return true;
}
