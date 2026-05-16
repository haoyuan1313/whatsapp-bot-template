/**
 * Orchestrates inbound WhatsApp: strict WORKER: routing, then LLM/heuristic router → specialists.
 */

import { config } from '../config.js';
import { routeIntent, heuristicRoute } from './router.js';
import { handle as handleSales } from './sales.js';
import { handle as handleLogistics } from './logistics.js';
import { handleWorkerMessage, handleStaffingGeneral } from './staffing.js';

/**
 * @param {*} session Persistent session object from sessions.js
 */
function mergeRouterIntoSession(session, route) {
  if (route.extractedEventDate) session.eventDate = route.extractedEventDate;
  if (route.extractedGuestCount != null && !Number.isNaN(Number(route.extractedGuestCount))) {
    session.guestCount = Number(route.extractedGuestCount);
  }
  session.lastIntent = route.intent;
}

/**
 * @param {{ from: string, body: string, session: object }} params
 * @returns {Promise<string>}
 */
export async function runOrchestrator({ from, body, session }) {
  const text = (body ?? '').trim();

  if (text.toUpperCase().startsWith('WORKER:')) {
    const reply = await handleWorkerMessage(text, { from, session });
    session.lastIntent = 'staffing';
    return reply;
  }

  let route;
  if (config.openaiApiKey.trim()) {
    route = await routeIntent(text, session);
  } else {
    route = heuristicRoute(text);
  }

  mergeRouterIntoSession(session, route);

  switch (route.intent) {
    case 'logistics':
      return handleLogistics(text, session);
    case 'staffing':
      return handleStaffingGeneral(text, session);
    case 'sales':
      return handleSales(text, session);
    case 'general':
    default:
      return handleSales(text, session);
  }
}
