import schedule from 'node-schedule';
import {
  listAnnouncements,
  listTelegramUsers,
  listTips,
  pickPersonalizedTip,
  updateAnnouncement,
  updateTip,
} from './telegramDb.js';
import {
  getTelegramBotToken,
  isSubscriptionExpired,
  sendAnnouncementToUsers,
  sendTipToUser,
} from './telegramBotService.js';

let schedulerJob: schedule.Job | null = null;
let tickInFlight = false;

function getLocalDateAndTime(timezone: string, now: Date): { localDate: string; localTime: string } {
  let safeTz = timezone || 'Africa/Lagos';
  try {
    Intl.DateTimeFormat(undefined, { timeZone: safeTz });
  } catch {
    safeTz = 'UTC';
  }
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  return {
    localDate: `${map.year}-${map.month}-${map.day}`,
    localTime: `${hour}:${map.minute}`,
  };
}

export async function runTelegramSchedulerTick(opts?: {
  forceAllOptedIn?: boolean;
}): Promise<{
  skipped?: string;
  dailyTipsSent: number;
  scheduledTipsSent: number;
  announcementsSent: number;
}> {
  if (tickInFlight) {
    return { skipped: 'tick_in_flight', dailyTipsSent: 0, scheduledTipsSent: 0, announcementsSent: 0 };
  }
  if (!getTelegramBotToken()) {
    return { skipped: 'bot_token_missing', dailyTipsSent: 0, scheduledTipsSent: 0, announcementsSent: 0 };
  }

  tickInFlight = true;
  let dailyTipsSent = 0;
  let scheduledTipsSent = 0;
  let announcementsSent = 0;

  try {
    const now = new Date();
    const nowMs = now.getTime();
    const users = listTelegramUsers();

    // 1. Per-user personalized daily tip matching user's preferred HH:mm in their IANA timezone
    for (const user of users) {
      if (!user.botStarted || user.botBlocked) continue;
      if (!user.preferences.optedIn || user.preferences.paused) continue;
      if (isSubscriptionExpired(user)) continue;

      const { localDate, localTime } = getLocalDateAndTime(user.preferences.timezone, now);
      const isDue = opts?.forceAllOptedIn || (
        localTime === user.preferences.notificationTime && user.lastSentLocalDate !== localDate
      );
      if (!isDue) continue;

      const tip = pickPersonalizedTip(user, user.lastTipIdSent);
      if (!tip) continue;

      const res = await sendTipToUser(user, tip, {
        kind: 'daily_tip',
        localDate,
      });
      if (res.ok) dailyTipsSent += 1;

      await new Promise((r) => setTimeout(r, 40));
    }

    // 2. Admin-scheduled one-off tips whose scheduledFor <= now
    const dueTips = listTips().filter(
      (t) => t.status === 'scheduled' && t.scheduledFor && new Date(t.scheduledFor).getTime() <= nowMs
    );
    for (const tip of dueTips) {
      const targets = users.filter(
        (u) =>
          u.botStarted &&
          !u.botBlocked &&
          u.preferences.optedIn &&
          !u.preferences.paused &&
          !isSubscriptionExpired(u)
      );
      for (const user of targets) {
        const res = await sendTipToUser(user, tip, { kind: 'daily_tip' });
        if (res.ok) scheduledTipsSent += 1;
        await new Promise((r) => setTimeout(r, 40));
      }
      updateTip(tip.id, { status: 'sent', sentAt: new Date().toISOString() });
    }

    // 3. Admin-scheduled announcements whose scheduledFor <= now
    const dueAnnouncements = listAnnouncements().filter(
      (a) =>
        a.status === 'scheduled' && a.scheduledFor && new Date(a.scheduledFor).getTime() <= nowMs
    );
    for (const ann of dueAnnouncements) {
      const targets = users.filter((u) => {
        if (!u.botStarted || u.botBlocked) return false;
        if (ann.targetAudience === 'all_started') return true;
        if (ann.targetAudience === 'active_subscribers') {
          return u.subscriptionStatus === 'active' && !isSubscriptionExpired(u);
        }
        return u.preferences.optedIn && !u.preferences.paused && !isSubscriptionExpired(u);
      });
      const stats = await sendAnnouncementToUsers(targets, ann);
      updateAnnouncement(ann.id, {
        status: stats.deliveredCount > 0 || targets.length === 0 ? 'sent' : 'failed',
        sentAt: new Date().toISOString(),
        recipientCount: stats.recipientCount,
        deliveredCount: stats.deliveredCount,
        failedCount: stats.failedCount,
      });
      announcementsSent += stats.deliveredCount;
    }

    return { dailyTipsSent, scheduledTipsSent, announcementsSent };
  } finally {
    tickInFlight = false;
  }
}

export function startTelegramScheduler(): void {
  if (schedulerJob) return;
  schedulerJob = schedule.scheduleJob('* * * * *', () => {
    void runTelegramSchedulerTick().catch((err) => {
      console.error('[TelegramScheduler] Tick error:', err);
    });
  });
  console.log('[TelegramScheduler] Started minute-tick scheduler for @SimeonfitnessappBot.');
}

export function isTelegramSchedulerRunning(): boolean {
  return Boolean(schedulerJob);
}
