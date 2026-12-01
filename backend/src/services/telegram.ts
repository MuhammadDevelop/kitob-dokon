import https from 'node:https';
import { config, normalizePhone } from '../config.js';
import { db } from '../db/database.js';
import { generateOtpCode, hashOtp } from './auth.js';

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    from?: { id: number; username?: string; first_name?: string };
    chat: { id: number };
    text?: string;
    contact?: { phone_number: string; user_id?: number; first_name?: string };
  };
}

let cachedBotUsername = 'ladonis_bot';
let pollingActive = false;
let pollAbortController: AbortController | null = null;
const pendingChatTokens = new Map<number, string>();

function tgCall<T = unknown>(method: string, body?: Record<string, unknown>, signal?: AbortSignal): Promise<T | null> {
  if (!config.telegramBotToken) return Promise.resolve(null);
  const payload = body ? JSON.stringify(body) : null;

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: 'api.telegram.org',
        port: 443,
        path: `/bot${config.telegramBotToken}/${method}`,
        method: payload ? 'POST' : 'GET',
        family: 4, // Force IPv4 to avoid Windows IPv6 fetch failures
        timeout: 20_000,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            }
          : undefined,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          try {
            const raw = Buffer.concat(chunks).toString('utf8');
            const data = JSON.parse(raw) as { ok: boolean; result?: T; description?: string };
            if (!data.ok) {
              reject(new Error(`Telegram API (${method}): ${data.description || 'Unknown error'}`));
              return;
            }
            resolve(data.result ?? null);
          } catch (e) {
            reject(e);
          }
        });
      },
    );

    const onAbort = () => {
      req.destroy(new Error('aborted'));
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    req.on('timeout', () => {
      req.destroy(new Error('Telegram request timeout'));
    });
    req.on('error', (err) => {
      reject(err);
    });

    if (payload) req.write(payload);
    req.end();
  });
}

export function getBotUsername(): string {
  return cachedBotUsername;
}

export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  extra?: Record<string, unknown>,
): Promise<boolean> {
  try {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      ...extra,
    });
    return true;
  } catch (err) {
    console.error('[Telegram] sendMessage failed:', err instanceof Error ? err.message : err);
    return false;
  }
}

export function issueAndSendOtp(phone: string, chatId: string | number): Promise<boolean> {
  const code = generateOtpCode();
  const codeHash = hashOtp(phone, code);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  db.prepare(`UPDATE otp_codes SET used_at = datetime('now') WHERE phone = ? AND used_at IS NULL`).run(phone);
  db.prepare(`INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES (?, ?, ?)`).run(phone, codeHash, expiresAt);

  const message =
    `🔐 <b>LADONIS Kitob Do'koni</b>\n\n` +
    `🇺🇿 Saytga kirish kodingiz: <code>${code}</code>\n` +
    `🇷🇺 Ваш код для входа на сайт: <code>${code}</code>\n\n` +
    `📲 Saytga qaytib shu 6 xonali kodni kiriting.\n` +
    `⏳ Kod 5 daqiqa amal qiladi. Uni hech kimga bermang!`;

  return sendTelegramMessage(chatId, message, {
    reply_markup: { remove_keyboard: true },
  });
}

export function getLinkedChatId(phone: string): string | null {
  const link = db.prepare(`SELECT chat_id FROM telegram_links WHERE phone = ?`).get(phone) as
    | { chat_id: string }
    | undefined;
  if (link?.chat_id) return link.chat_id;

  const user = db.prepare(`SELECT telegram_chat_id FROM users WHERE phone = ?`).get(phone) as
    | { telegram_chat_id: string | null }
    | undefined;
  return user?.telegram_chat_id || null;
}

async function handleUpdate(update: TelegramUpdate): Promise<void> {
  const msg = update.message;
  if (!msg || !msg.from) return;

  const chatId = msg.chat.id;
  const text = (msg.text || '').trim();

  if (text.startsWith('/start')) {
    const parts = text.split(/\s+/);
    const param = parts[1] || '';
    if (param.startsWith('login_') || param.startsWith('auth_')) {
      const token = param.replace(/^(login_|auth_)/, '');
      pendingChatTokens.set(chatId, token);
    }

    await sendTelegramMessage(
      chatId,
      `📚 <b>LADONIS Kitob Do'koniga xush kelibsiz!</b>\n` +
        `Добро пожаловать в книжный магазин <b>LADONIS</b>!\n\n` +
        `🇺🇿 Xavfsiz kirish va kod olish uchun pastdagi tugma orqali telefon raqamingizni yuboring.\n` +
        `🇷🇺 Для безопасного входа и получения кода отправьте свой номер телефона по кнопке ниже.`,
      {
        reply_markup: {
          keyboard: [
            [{ text: '📱 Telefon raqamni yuborish / Отправить номер', request_contact: true }],
          ],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      },
    );
    return;
  }

  if (msg.contact) {
    // Security check: ensure the contact belongs strictly to the Telegram sender
    if (!msg.contact.user_id || msg.contact.user_id !== msg.from.id) {
      await sendTelegramMessage(
        chatId,
        `⚠️ Xavfsizlik talabi: faqat o'zingizning telefon raqamingizni yuboring!\n` +
          `⚠️ Требование безопасности: отправьте только свой собственный номер!`,
      );
      return;
    }

    const phone = normalizePhone(msg.contact.phone_number);
    if (phone.length < 9) {
      await sendTelegramMessage(chatId, `❌ Noto'g'ri telefon raqam formati.`);
      return;
    }

    db.prepare(`
      INSERT INTO telegram_links (phone, chat_id, username, first_name, linked_at)
      VALUES (?, ?, ?, ?, datetime('now'))
      ON CONFLICT(phone) DO UPDATE SET
        chat_id = excluded.chat_id,
        username = excluded.username,
        first_name = excluded.first_name,
        linked_at = datetime('now')
    `).run(phone, String(chatId), msg.from.username || null, msg.from.first_name || null);

    db.prepare(`UPDATE users SET telegram_chat_id = ?, updated_at = datetime('now') WHERE phone = ?`).run(
      String(chatId),
      phone,
    );

    const token = pendingChatTokens.get(chatId);
    if (token) {
      const session = db
        .prepare(`SELECT token, phone, expires_at FROM link_sessions WHERE token = ? AND status = 'pending'`)
        .get(token) as { token: string; phone: string | null; expires_at: string } | undefined;

      if (session && new Date(session.expires_at).getTime() > Date.now()) {
        if (session.phone && session.phone !== phone) {
          await sendTelegramMessage(
            chatId,
            `⚠️ Saytda kiritilgan raqam (+${session.phone}) sizning Telegram raqamingiz (+${phone}) bilan mos kelmadi.`,
            { reply_markup: { remove_keyboard: true } },
          );
          return;
        }
        db.prepare(`UPDATE link_sessions SET phone = ?, status = 'linked' WHERE token = ?`).run(phone, token);
        pendingChatTokens.delete(chatId);
        await issueAndSendOtp(phone, chatId);
        return;
      }
      pendingChatTokens.delete(chatId);
    }

    // Fallback: link any active pending session for this phone or issue fresh OTP
    const activeSession = db
      .prepare(
        `SELECT token FROM link_sessions WHERE phone = ? AND status = 'pending' AND expires_at > ? ORDER BY created_at DESC LIMIT 1`,
      )
      .get(phone, new Date().toISOString()) as { token: string } | undefined;

    if (activeSession) {
      db.prepare(`UPDATE link_sessions SET status = 'linked' WHERE token = ?`).run(activeSession.token);
      await issueAndSendOtp(phone, chatId);
    } else {
      await issueAndSendOtp(phone, chatId);
    }
    return;
  }

  // If user sends plain text instead of using the button, remind them to tap the button for security
  if (text && !text.startsWith('/')) {
    await sendTelegramMessage(
      chatId,
      `🔒 Xavfsizlik uchun raqamni qo'lda yozmang — pastdagi <b>«📱 Telefon raqamni yuborish»</b> tugmasini bosing.\n` +
        `🔒 В целях безопасности нажмите кнопку <b>«📱 Отправить номер»</b> ниже.`,
      {
        reply_markup: {
          keyboard: [
            [{ text: '📱 Telefon raqamni yuborish / Отправить номер', request_contact: true }],
          ],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      },
    );
  }
}

export async function startTelegramBot(): Promise<void> {
  if (!config.telegramBotToken) {
    console.warn('[Telegram] TELEGRAM_BOT_TOKEN not set; bot polling skipped.');
    return;
  }

  try {
    await tgCall('deleteWebhook', { drop_pending_updates: false }).catch(() => null);
    const me = await tgCall<{ username?: string }>('getMe');
    if (me?.username) {
      cachedBotUsername = me.username;
      console.log(`[Telegram] Connected as @${cachedBotUsername}`);
    }
  } catch (err) {
    console.error('[Telegram] getMe failed:', err instanceof Error ? err.message : err);
  }

  pollingActive = true;
  let offset = 0;

  const pollLoop = async () => {
    while (pollingActive) {
      try {
        pollAbortController = new AbortController();
        const updates = await tgCall<TelegramUpdate[]>(
          'getUpdates',
          { offset, timeout: 10, allowed_updates: ['message'] },
          pollAbortController.signal,
        );
        if (Array.isArray(updates)) {
          for (const upd of updates) {
            offset = upd.update_id + 1;
            await handleUpdate(upd);
          }
        }
      } catch (err) {
        if (!pollingActive) break;
        const message = err instanceof Error ? err.message : String(err);
        if (!message.includes('aborted')) {
          const delayMs = message.includes('409') ? 5000 : 3000;
          console.error('[Telegram] Polling error:', message);
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
    }
  };

  void pollLoop();
}

export function stopTelegramBot(): void {
  pollingActive = false;
  pollAbortController?.abort();
}
