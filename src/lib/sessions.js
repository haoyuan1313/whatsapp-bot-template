const store = new Map();

const MAX_TURNS = 12;

export function createEmptySession() {
  return {
    eventDate: null,
    guestCount: null,
    lastIntent: null,
    /** When user picks a row on the WhatsApp List Picker, specialists use this for context. */
    focusedService: null,
    /** Numbered “Our Services” block is sent via TwiML once, then only agent replies. */
    introServicesBlockSent: false,
    recentTurns: [],
  };
}

/** @param {string} whatsappFrom e.g. whatsapp:+61... */
export function getSession(whatsappFrom) {
  const key = whatsappFrom || 'unknown';
  if (!store.has(key)) {
    store.set(key, createEmptySession());
  }
  return store.get(key);
}

/**
 * @param {ReturnType<createEmptySession>} session
 */
export function recordTurn(session, userText, assistantReply) {
  session.recentTurns.push({
    at: new Date().toISOString(),
    user: (userText ?? '').slice(0, 2000),
    assistant: (assistantReply ?? '').slice(0, 2000),
  });
  if (session.recentTurns.length > MAX_TURNS) {
    session.recentTurns.splice(0, session.recentTurns.length - MAX_TURNS);
  }
}

/**
 * @returns {string} compact transcript for routers / agents
 */
export function summarizeRecent(session) {
  if (!session.recentTurns.length) return '(no prior turns in session)';
  return session.recentTurns
    .map((t) => `User: ${t.user}\nAssistant: ${t.assistant}`)
    .join('\n---\n');
}
