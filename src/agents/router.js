import { chatCompletion } from '../lib/openaiClient.js';
import { config } from '../config.js';
import { summarizeRecent } from '../lib/sessions.js';

const INTENTS = ['sales', 'logistics', 'staffing', 'general'];

/**
 * @typedef {{ intent: string, extractedEventDate: string|null, extractedGuestCount: number|null, reason?: string }} RouteResult
 */

/**
 * Lightweight keyword router when OPENAI_API_KEY is missing (dev / outage).
 * @returns {RouteResult}
 */
export function heuristicRoute(text) {
  const t = text.toLowerCase();
  if (/^\s*\[interactive menu\]/i.test(text) || /\bguest chose service:/i.test(text)) {
    return {
      intent: 'sales',
      extractedEventDate: null,
      extractedGuestCount: null,
    };
  }
  if (/milk|bean|coffee bean|liter|litre|\bkg\b|power|amp|circuit|electric|consumption|inventory|stock|generator/i.test(t)) {
    let guestCount = null;
    const g = text.match(/\b(\d{1,4})\s*(guests|people|pax|attendees)?\b/i);
    if (g) guestCount = Number(g[1]);
    return {
      intent: 'logistics',
      extractedEventDate: null,
      extractedGuestCount: guestCount,
    };
  }
  if (/hours|timesheet|shift|worker|staff|payroll|check\s*-?in/i.test(t)) {
    return { intent: 'staffing', extractedEventDate: null, extractedGuestCount: null };
  }
  let guestCount = null;
  const g2 = text.match(/\b(\d{1,4})\s*(guests|people|pax)\b/i);
  if (g2) guestCount = Number(g2[1]);

  let dateIso = null;
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) dateIso = iso[1];

  return {
    intent: 'sales',
    extractedEventDate: dateIso,
    extractedGuestCount: guestCount,
  };
}

function safeParseRoute(raw, fallbackIntent = 'general') {
  try {
    const obj = JSON.parse(raw);
    const intent =
      typeof obj.intent === 'string' && INTENTS.includes(obj.intent) ? obj.intent : fallbackIntent;
    const extractedEventDate =
      typeof obj.extractedEventDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.extractedEventDate.trim())
        ? obj.extractedEventDate.trim()
        : null;

    let extractedGuestCount = null;
    if (obj.extractedGuestCount != null && !Number.isNaN(Number(obj.extractedGuestCount))) {
      extractedGuestCount = Number(obj.extractedGuestCount);
    }

    return { intent, extractedEventDate, extractedGuestCount, reason: obj.reason ?? '' };
  } catch {
    return { intent: fallbackIntent, extractedEventDate: null, extractedGuestCount: null, reason: 'parse_fallback' };
  }
}

/**
 * LLM router (orchestrator brain): pick specialist + extract session hints.
 * @returns {Promise<RouteResult>}
 */
export async function routeIntent(userText, session) {
  if (!config.openaiApiKey.trim()) {
    return heuristicRoute(userText);
  }

  const system = `You are the CartHire orchestrator router. Read the user message and recent chat. Output ONLY valid JSON with keys:
- intent: one of "sales" | "logistics" | "staffing" | "general"
  - sales: pricing, packages, quotes, bookings, CartHire services, availability windows
  - logistics: milk volume, bean weight, inventory, equipment power, generators, electrical load for the bar
  - staffing: worker questions, shifts, hours submission (NOT lines starting WORKER: — those are handled elsewhere)
  - general: tiny talk, language questions, unrelated small talk (still friendly; general can hand off to sales next time)
- extractedEventDate: string YYYY-MM-DD if user clearly states an event date, else null
- extractedGuestCount: integer if user states guest/attendee count, else null
- reason: short internal note (optional)

Known session: eventDate=${session.eventDate ?? 'null'}, guestCount=${session.guestCount ?? 'null'}, lastIntent=${session.lastIntent ?? 'null'}, focusedService=${session.focusedService ?? 'null'}

Recent conversation:
${summarizeRecent(session)}`;

  const raw = await chatCompletion(
    [
      { role: 'system', content: system },
      { role: 'user', content: userText },
    ],
    { json: true, temperature: 0.1, maxTokens: 250 },
  );

  return safeParseRoute(raw, 'general');
}
