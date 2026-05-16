import { config } from '../config.js';
import { chatCompletion } from '../lib/openaiClient.js';
import { summarizeRecent } from '../lib/sessions.js';

const ML_PER_DRINK = 180;
const G_BEANS_PER_DRINK = 19;
const DEFAULT_DRINKS_PER_GUEST = 1.4;

function extractGuestCount(text, session) {
  if (session.guestCount != null) return session.guestCount;
  const m = text.match(/\b(\d{1,4})\s*(guests|people|pax|attendees)\b/i);
  if (m) return Number(m[1]);
  const forN = text.match(/\b(?:for|of|about)\s+(\d{1,4})\b/i);
  if (forN) return Number(forN[1]);
  return null;
}

function computeStock(guests) {
  const drinks = Math.ceil(guests * DEFAULT_DRINKS_PER_GUEST);
  const milkLiters = (drinks * ML_PER_DRINK) / 1000;
  const beansKg = (drinks * G_BEANS_PER_DRINK) / 1000;
  return { drinks, milkLiters, beansKg };
}

/**
 * Logistics specialist: stock + power guidance.
 * @returns {Promise<string>}
 */
export async function handle(userText, session) {
  const guests = extractGuestCount(userText, session);

  if (guests == null || guests < 1) {
    return [
      'Logistics: I need an approximate guest count (and your event date if you have it) to estimate milk and beans.',
      `If you already told us before in this chat, just say "same as before" or give a number — session currently has guestCount=${session.guestCount ?? 'not set'}.`,
      'Power rule of thumb: plan a dedicated 15A circuit minimum for a 2-group espresso setup + grinder; 20–32A is safer if water boiler / hot water tap runs concurrently (no extension reels for high load).',
    ].join('\n');
  }

  const { drinks, milkLiters, beansKg } = computeStock(guests);
  const deterministic = [
    `Logistics (planning estimates for ~${guests} guests, ~${drinks} drinks at ${DEFAULT_DRINKS_PER_GUEST} drinks/guest):`,
    `• Milk (latte/cap heavy mix): ~${milkLiters.toFixed(1)} L total service milk (round up for waste + foam).`,
    `• Coffee beans: ~${beansKg.toFixed(2)} kg espresso blend (add ~10% buffer for dial-in).`,
    `• Power: minimum one dedicated 15A for machine+grinder; prefer 20–32A if boiler + rinse / hot water runs at peak. Confirm venue supply on site survey.`,
  ].join('\n');

  if (!config.openaiApiKey.trim()) {
    return deterministic;
  }

  const system = `You are the CartHire Logistics specialist. Keep WhatsApp replies short and practical.
You MUST preserve the numeric estimates from the planner block (milk liters, beans kg, drink count) — you may rephrase and add setup tips (ice, backup milk, oat split) but do not change the math order of magnitude.
Mention that figures are planning estimates until site survey.

Session: eventDate=${session.eventDate ?? 'unknown'}, guestCount=${session.guestCount ?? guests}

Recent conversation:
${summarizeRecent(session)}`;

  return chatCompletion(
    [
      { role: 'system', content: system },
      { role: 'user', content: `${userText}\n\n---\nPlanner block:\n${deterministic}` },
    ],
    { maxTokens: 500, temperature: 0.25 },
  );
}
