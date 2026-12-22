# Simeon Fitness — Telegram Bot & Mini App Setup Guide (`@SimeonfitnessappBot`)

This guide covers everything needed to connect **Simeon Fitness** to **`@SimeonfitnessappBot`**, configure secure Mini App & Login Widget authentication, enable scheduled daily tips with animated Coach Simeon demonstrations, and verify production readiness.

---

## 1. Required Environment Variables

Configure these in **AI Studio → Settings → Secrets** (or your production host environment). **Never** prefix `TELEGRAM_BOT_TOKEN` with `VITE_` or commit real values to Git.

| Variable | Required | Description |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | **Yes** | Bot API token issued by `@BotFather` for `@SimeonfitnessappBot`. |
| `TELEGRAM_BOT_USERNAME` | Yes | `SimeonfitnessappBot` (without `@`). |
| `TELEGRAM_WEBHOOK_SECRET` | **Yes** | Random 32+ character string validated on `POST /api/telegram/webhook`. |
| `TELEGRAM_ADMIN_PASSCODE` | Recommended | Admin dashboard passcode (min 8 chars). If omitted, you can initialize a one-time hashed passcode directly on the Admin Dashboard first-run setup screen. |
| `TELEGRAM_MINI_APP_URL` | **Yes** | Public HTTPS URL of your deployed Simeon Fitness app (e.g. `https://your-app.run.app`). |
| `SESSION_SECRET` | Optional | Long random secret used to sign in-memory user/admin Bearer tokens (auto-generated securely per boot if omitted). |

Generate a strong webhook secret:
```bash
openssl rand -hex 32
```

---

## 2. Configure `@SimeonfitnessappBot` in `@BotFather`

1. Open Telegram and message **`@BotFather`**.
2. Run `/mybots` → select **`@SimeonfitnessappBot`**.
3. **API Token**: Copy the token into `TELEGRAM_BOT_TOKEN`.
4. **Domain (for browser Login Widget)**:
   - Run `/setdomain`
   - Select `@SimeonfitnessappBot`
   - Enter your deployed HTTPS hostname (no `https://`, e.g. `your-app.run.app`).
5. **Menu Button / Mini App**:
   - In BotFather → **Bot Settings → Menu Button → Configure menu button**
   - Set URL to your `TELEGRAM_MINI_APP_URL` (e.g. `https://your-app.run.app`).
   - Set button text to `Open Simeon Fitness`.
6. **Bot Commands**:
   - Run `/setcommands` and paste:
     ```text
     start - Connect your account & start daily fitness tips
     tip - Get a personalized Coach Simeon tip right now
     resume - Turn on daily automatic fitness tips
     pause - Pause daily fitness tips
     stop - Unsubscribe from daily messages
     status - View your schedule, goal & streak
     help - Show available commands
     ```

---

## 3. Configure the Webhook

After deploying to a public HTTPS URL, register your webhook so Telegram forwards `/start`, `/pause`, `/resume`, `/stop`, `/tip`, `/status`, and inline button presses to your backend.

### Option A: One-click in the App
1. Open the **Telegram** tab inside Simeon Fitness.
2. Switch to **Admin Dashboard** and unlock it.
3. Open **Webhook & Guide**, enter your HTTPS deployment URL, and click **Set Webhook**.

### Option B: Using `curl`
```bash
curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://<YOUR_DEPLOYED_DOMAIN>/api/telegram/webhook",
    "secret_token": "'"${TELEGRAM_WEBHOOK_SECRET}"'",
    "allowed_updates": ["message", "callback_query"]
  }'
```

Verify the active webhook:
```bash
curl "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo"
```

Expected response includes `"url": "https://<YOUR_DEPLOYED_DOMAIN>/api/telegram/webhook"` and `"last_error_message"` absent.

---

## 4. Deployment & Persistence Notes

- **Build command**: `npm run build`
- **Start command**: `npm start` (runs Express server serving both `/api/telegram/*` and the compiled Vite SPA on port `3000`).
- **Database storage**: All Telegram users, preferences, workout progress, daily tips, announcements, uploaded exercise demo metadata, admin passcode hash (`scrypt`), and delivery logs are persisted atomically to `data/telegram_db.json` (plus uploaded demo binaries in `public/uploads/telegram-demos/`).
- **Scaling note**: Single-instance deployments work out of the box. If you scale horizontally across multiple stateless containers, mount a persistent volume for `data/` and `public/uploads/`, or migrate `src/services/telegramDb.ts` to PostgreSQL (Cloud SQL) / Firestore.
- **Rate limits & reliability**:
  - Bulk broadcasts pace outbound messages at ~25 msgs/sec.
  - HTTP `429` responses automatically back off using Telegram’s `retry_after` parameter.
  - HTTP `403` blocked/deactivated errors automatically mark `botBlocked: true` and set `optedIn: false` so blocked users are no longer retried.
  - Users who have not pressed **Start** in `@SimeonfitnessappBot` are skipped safely and prompted in the UI with a direct `https://t.me/SimeonfitnessappBot?start=app` link.
  - Expired subscriptions (`subscriptionStatus === 'expired'` or past `subscriptionExpiresAt`) are excluded from automated daily tips.
- **Coach Simeon animations**: Every pre-seeded daily tip across all 8 categories uses the existing realistic Coach Simeon animated GIFs in `/public/assets/gifs/` and uploads them directly via `multipart/form-data` (`sendAnimation`), so delivery succeeds reliably even before external CDN caching.

---

## 5. End-to-End Testing Checklist

1. **Status endpoint**: Visit `GET /api/telegram/status` and confirm `configured: true`, `botUsername: "SimeonfitnessappBot"`, `webhookConfigured: true`, `schedulerRunning: true`.
2. **Unauthorized guards**:
   - `GET /api/telegram/me` without Bearer token returns `401`.
   - `GET /api/telegram/admin/overview` without admin token returns `401`.
   - `POST /api/telegram/webhook` with a wrong `X-Telegram-Bot-Api-Secret-Token` returns `401`.
3. **Start bot permission**: Open `https://t.me/SimeonfitnessappBot?start=app`, press **Start**, and confirm the welcome message with inline buttons arrives.
4. **Mini App auto-login**: Tap the Menu Button (`Open Simeon Fitness`) inside Telegram. Confirm your Telegram name, avatar, and `@username` appear automatically without entering any password or code.
5. **Browser Login Widget**: Open the deployed URL in a regular browser, click **Continue with Telegram**, approve in Telegram, and verify your profile loads.
6. **Preferences & Pause/Resume**: Set notification time to 2 minutes from now in your timezone, opt in, and verify the animated Coach Simeon tip arrives automatically. Test `/pause`, `/resume`, and `/stop`.
7. **Admin Dashboard**:
   - Unlock with `TELEGRAM_ADMIN_PASSCODE` (or complete first-run setup).
   - Create a custom tip, upload a GIF/MP4 demo, verify preview, and click **Send Now**.
   - Check **Stats & Logs** to confirm delivery rate and log entries update accurately.
