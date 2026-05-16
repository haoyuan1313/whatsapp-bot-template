import { readFile } from 'fs/promises';
import path from 'path';
import { config } from '../config.js';
import { chatCompletion } from '../lib/openaiClient.js';
import { PROJECT_ROOT } from '../lib/paths.js';
import { summarizeRecent } from '../lib/sessions.js';

let cachedJson = null;
let cachedAt = 0;
const CACHE_MS = 60_000;

async function loadServicesCatalog() {
  const now = Date.now();
  if (cachedJson && now - cachedAt < CACHE_MS) return cachedJson;
  const file = path.join(PROJECT_ROOT, 'coffeeServices.json');
  const raw = await readFile(file, 'utf8');
  cachedJson = JSON.parse(raw);
  cachedAt = now;
  return cachedJson;
}

function catalogFallbackSummary(catalog) {
  const lines = (catalog.packages ?? []).map(
    (p) => `• ${p.name}: ${p.priceFlat != null ? `$${p.priceFlat} ${catalog.currency}` : `from $${p.priceFrom} ${catalog.currency}`} — ${(p.includes ?? []).join(', ')}`,
  );
  return [`CartHire packages (see coffeeServices.json):`, ...lines, catalog.availabilityPolicy ?? ''].join('\n');
}

/**
 * Sales specialist: answers pricing / packages using coffeeServices.json as source of truth.
 * @returns {Promise<string>}
 */
export async function handle(userText, session) {
  const catalog = await loadServicesCatalog().catch(() => null);
  if (!catalog) {
    return 'CartHire sales: catalog temporarily unavailable. Please email your event date, location, and guest count.';
  }

  if (!config.openaiApiKey.trim()) {
    return `${catalogFallbackSummary(catalog)}\n\nReply with your event date, city, and approximate guests for a tailored quote.`;
  }

  const system = `You are the CartHire Sales specialist on WhatsApp. Be concise and warm.
Use ONLY the JSON catalog below for prices, inclusions, and availability policy. If something is not in the catalog, say you will confirm with ops — do not invent prices.
Match the user's language when possible (e.g. Chinese if they write Chinese).

Session context: eventDate=${session.eventDate ?? 'unknown'}, guestCount=${session.guestCount ?? 'unknown'}, focusedCartHireLine=${session.focusedService ?? 'none'}

Catalog:
${JSON.stringify(catalog)}

Recent conversation:
${summarizeRecent(session)}`;

  return chatCompletion(
    [
      { role: 'system', content: system },
      { role: 'user', content: userText },
    ],
    { maxTokens: 600, temperature: 0.35 },
  );
}
