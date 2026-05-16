import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.join(__dirname, '..', '.env');
const loaded = dotenv.config({ path: rootEnvPath });
if (loaded.error?.code === 'ENOENT') {
  dotenv.config();
} else if (loaded.error) {
  console.warn(`[CartHire] Could not read .env from ${rootEnvPath}: ${loaded.error.message}`);
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ?? '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ?? '',
  /** Sandbox “send to” number (Twilio’s shared sandbox). Override if Twilio assigns a different one. */
  twilioWhatsappSandbox: process.env.TWILIO_WHATSAPP_SANDBOX || 'whatsapp:+14155238886',
  /** Read on each access so injected env vars (and tests) stay consistent. */
  get openaiApiKey() {
    return process.env.OPENAI_API_KEY ?? '';
  },
  get openaiModel() {
    return process.env.OPENAI_MODEL || 'gpt-4o-mini';
  },
  /** e.g. https://api.openai.com/v1 or a compatible proxy base */
  get openaiApiBase() {
    const raw = process.env.OPENAI_API_BASE || 'https://api.openai.com/v1';
    return raw.replace(/\/$/, '');
  },
};

export function assertTwilioEnv() {
  const missing = [];
  if (!config.twilioAccountSid) missing.push('TWILIO_ACCOUNT_SID');
  if (!config.twilioAuthToken) missing.push('TWILIO_AUTH_TOKEN');
  if (missing.length) {
    console.warn(
      `[CartHire] Missing env: ${missing.join(', ')}. Set them in .env for production Twilio API usage.`,
    );
  }
  if (!config.openaiApiKey.trim()) {
    console.warn('[CartHire] OPENAI_API_KEY is not set — WhatsApp replies will use a static fallback until it is configured.');
  } else {
    console.info(`[CartHire] AI replies enabled (model: ${config.openaiModel})`);
  }
}
