/**
 * CartHire WhatsApp List Picker titles (must match list template item text for matching inbound replies).
 */
export const MENU_SERVICES = [
  'Coffee Cart Hire',
  'Pizza Hire',
  'Gelato Cart',
  'Coffee Van Hire',
  'Juice Cart',
  'Acai Carts',
  'Catering',
  'Pop Up Shop',
  'Carts For Sale',
];

const MENU_LOWER = new Set(MENU_SERVICES.map((s) => s.toLowerCase()));

function slugifyListId(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 50);
}

/** Maps list row ids (Content API) back to canonical service names. */
const LIST_ID_TO_SERVICE = Object.fromEntries(
  MENU_SERVICES.map((t) => [slugifyListId(t), t]),
);

/** Strip WhatsApp italic/bold wrappers and normalize spaces. */
export function normalizeInboundText(raw) {
  return String(raw ?? '')
    .replace(/^\u200B/, '')
    .replace(/^\s*\*+|^\s*_+|^\s*~+/, '')
    .replace(/\*+\s*$|_+\s*$|~+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Twilio WhatsApp sends the tapped row title in Body and/or ButtonText depending on payload version.
 * @param {string | undefined} body
 * @param {string | undefined} buttonText
 */
export function resolveSelection(body, buttonText) {
  const enhanced = resolveSelectionEnhanced(body, buttonText);
  return enhanced;
}

/**
 * Resolves menu choice from inbound webhook (exact title, slug id, or contained title).
 */
export function resolveSelectionEnhanced(body, buttonText, extraCandidates = []) {
  const blobs = [...extraCandidates, body, buttonText]
    .flatMap((s) => {
      const n = normalizeInboundText(s);
      return n ? [n.toLowerCase(), n] : [];
    })
    .filter(Boolean);

  const uniq = [...new Set(blobs)];

  for (const segment of uniq) {
    const keyLower = typeof segment === 'string' ? segment.toLowerCase() : segment;

    // Exact menu title match
    if (MENU_LOWER.has(keyLower)) {
      return MENU_SERVICES.find((s) => s.toLowerCase() === keyLower) ?? null;
    }

    // List row id returned as body (e.g. coffee_cart_hire)
    if (LIST_ID_TO_SERVICE[keyLower]) {
      return LIST_ID_TO_SERVICE[keyLower];
    }
  }

  // Longest service name contained in inbound text (handles “I want Coffee Cart Hire”)
  const combined = uniq
    .filter((x) => typeof x === 'string')
    .join(' ')
    .toLowerCase();

  if (combined.length >= 4) {
    const sorted = [...MENU_SERVICES].sort((a, b) => b.length - a.length);
    for (const svc of sorted) {
      const needle = svc.toLowerCase();
      if (needle.length >= 3 && combined.includes(needle)) {
        return svc;
      }
    }
  }

  return null;
}

/** Twilio Content list-picker rows (stable ids for analytics / future routing). */
export function listPickerItems() {
  return MENU_SERVICES.map((title) => ({
    id: slugifyListId(title),
    item: title.slice(0, 24),
    description: `Enquire about ${title}`.slice(0, 72),
  }));
}

/** Verbatim WhatsApp copy: numbered services, then agent reply follows in a separate bubble. */
export const SERVICES_BLOCK_MESSAGE = `CartHire — *Our Services*
Reply with the exact option name listed below.

1. Coffee Cart Hire
2. Pizza Hire
3. Gelato Cart
4. Coffee Van Hire
5. Juice Cart
6. Acai Carts
7. Catering
8. Pop Up Shop
9. Carts For Sale`;

/** @deprecated use SERVICES_BLOCK_MESSAGE */
export function plainTextMenuFallback() {
  return SERVICES_BLOCK_MESSAGE;
}
