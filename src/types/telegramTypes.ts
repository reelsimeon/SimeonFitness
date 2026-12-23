export type TelegramTipCategory =
  | 'morning_workout'
  | 'afternoon_tip'
  | 'evening_stretch'
  | 'hydration_reminder'
  | 'nutrition_suggestion'
  | 'motivation'
  | 'rest_recovery'
  | 'personalized_exercise';

export const TELEGRAM_TIP_CATEGORY_LABELS: Record<TelegramTipCategory, string> = {
  morning_workout: 'Morning Workout Routine',
  afternoon_tip: 'Afternoon Fitness Tip',
  evening_stretch: 'Evening Stretching',
  hydration_reminder: 'Daily Hydration Reminder',
  nutrition_suggestion: 'Healthy Nutrition Suggestion',
  motivation: 'Workout Motivation',
  rest_recovery: 'Rest & Recovery Advice',
  personalized_exercise: 'Personalized Exercise',
};

export type FitnessGoal =
  | 'fat_loss'
  | 'muscle_gain'
  | 'strength'
  | 'endurance'
  | 'mobility'
  | 'general_fitness';

export const FITNESS_GOAL_LABELS: Record<FitnessGoal, string> = {
  fat_loss: 'Fat Loss & Conditioning',
  muscle_gain: 'Muscle Gain',
  strength: 'Strength & Power',
  endurance: 'Stamina & Endurance',
  mobility: 'Mobility & Flexibility',
  general_fitness: 'General Fitness',
};

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export type SubscriptionStatus = 'free' | 'active' | 'expired' | 'paused';

export interface TelegramPreferences {
  optedIn: boolean;
  paused: boolean;
  /** 24-hour HH:mm format in user's local timezone */
  notificationTime: string;
  /** IANA timezone string, e.g. 'Africa/Lagos' */
  timezone: string;
  fitnessGoal: FitnessGoal;
  experienceLevel: ExperienceLevel;
  categories: TelegramTipCategory[];
}

export interface TelegramWorkoutProgress {
  completedWorkouts: number;
  streakDays: number;
  totalMinutes: number;
  hydrationGlasses: number;
  lastWorkoutAt?: string;
  lastWorkoutTitle?: string;
  updatedAt: string;
}

export interface TelegramUserProfile {
  telegramId: string;
  firstName: string;
  lastName?: string;
  username?: string;
  photoUrl?: string;
  languageCode?: string;
  botStarted: boolean;
  botStartedAt?: string;
  botBlocked: boolean;
  botBlockedAt?: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt?: string;
  preferences: TelegramPreferences;
  progress: TelegramWorkoutProgress;
  lastSentLocalDate?: string;
  lastTipIdSent?: string;
  totalMessagesSent: number;
  email?: string;
  loginCount?: number;
  lastAuthMethod?: 'mini_app' | 'widget' | 'bot_start';
  totalEmailsSent?: number;
  lastEmailSentAt?: string;
  createdAt: string;
  lastLoginAt: string;
  adminNotes?: string;
}

export interface TelegramDailyTip {
  id: string;
  title: string;
  category: TelegramTipCategory;
  message: string;
  coachingCue: string;
  durationLabel?: string;
  mediaUrl: string;
  mediaType: 'gif' | 'video' | 'image';
  targetGoals: FitnessGoal[];
  targetLevels: ExperienceLevel[];
  scheduledFor?: string;
  sentAt?: string;
  status: 'active' | 'scheduled' | 'sent' | 'draft';
  createdAt: string;
  updatedAt: string;
}

export interface TelegramAdminAnnouncement {
  id: string;
  title: string;
  message: string;
  mediaUrl?: string;
  mediaType?: 'gif' | 'video' | 'image';
  scheduledFor?: string;
  status: 'scheduled' | 'sent' | 'failed';
  targetAudience: 'opted_in' | 'active_subscribers' | 'all_started';
  recipientCount: number;
  deliveredCount: number;
  failedCount: number;
  createdAt: string;
  sentAt?: string;
}

export interface TelegramDeliveryLog {
  id: string;
  telegramId: string;
  userDisplayName: string;
  username?: string;
  kind: 'daily_tip' | 'announcement' | 'test_tip' | 'bot_reply' | 'email_tip';
  channel?: 'telegram' | 'email';
  refId?: string;
  title: string;
  status:
    | 'delivered'
    | 'blocked'
    | 'rate_limited'
    | 'failed'
    | 'skipped_not_started'
    | 'skipped_expired'
    | 'simulated';
  httpStatus?: number;
  errorMessage?: string;
  retryAfterSec?: number;
  createdAt: string;
}

export interface TelegramDeliveryStats {
  totalUsers: number;
  optedInUsers: number;
  botStartedUsers: number;
  blockedUsers: number;
  expiredSubscriptions: number;
  emailUsersCount?: number;
  totalLogins?: number;
  totalEmailsSent?: number;
  totalAttempts: number;
  deliveredCount: number;
  failedCount: number;
  rateLimitedCount: number;
  blockedDeliveryCount: number;
  deliveryRate: number;
  last24hDelivered: number;
}

export interface TelegramDemoAsset {
  id: string;
  label: string;
  url: string;
  mediaType: 'gif' | 'video' | 'image';
  source: 'builtin' | 'uploaded';
  mimeType: string;
  sizeBytes?: number;
  createdAt: string;
}

export interface TelegramIntegrationStatus {
  configured: boolean;
  botUsername: string;
  miniAppUrl: string;
  webhookConfigured: boolean;
  adminConfigured: boolean;
  needsAdminSetup: boolean;
  schedulerRunning: boolean;
  emailConfigured?: boolean;
  sessionSecretConfigured?: boolean;
}
