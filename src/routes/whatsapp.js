import express from 'express';
import twilio from 'twilio';
import { config } from '../config.js';
import { runOrchestrator } from '../agents/orchestrator.js';
import { fallbackWhatsAppReply } from '../lib/responses.js';
import { logLead } from '../lib/leads.js';
import { getSession, recordTurn } from '../lib/sessions.js';
import {
  resolveSelectionEnhanced,
  normalizeInboundText,
  SERVICES_BLOCK_MESSAGE,
} from '../menu/carthire-services.js';
import { sendCartHireServicesListWhatsApp } from '../lib/twilioListOutbound.js';

const router = express.Router();

const ALWAYS_PREPEND_SERVICES_BLOCK =
  process.env.CARTHIRE_ALWAYS_PREPEND_SERVICES_BLOCK === '1' ||
  process.env.CARTHIRE_ALWAYS_PREPEND_SERVICES_BLOCK === 'true' ||
  process.env.CARTHIR_ALWAYS_PREPEND_SERVICES_BLOCK === '1' ||
  process.env.CARTHIR_ALWAYS_PREPEND_SERVICES_BLOCK === 'true';

/** User spells out they want the interactive services sheet (optional UI; agents answer everything else). */
const MENU_TRIGGERS = new Set([
  'menu',
  'services',
  'home',
  'main menu',
  'service list',
  'list',
  'start over',
  'restart',
  'catalog',
  'catalogue',
]);

router.get('/', (_req, res) => {
  const aiKeyLoaded = Boolean(config.openaiApiKey.trim());
  res.json({
    ok: true,
    service: 'CartHire WhatsApp · multi-agent orchestrator (+ optional Twilio list UI)',
    twilioWhatsAppSandboxTo: config.twilioWhatsappSandbox,
    openaiKeyConfigured: aiKeyLoaded,
    openaiModel: aiKeyLoaded ? config.openaiModel : null,
    agents: ['orchestrator/router', 'sales+coffeeServices.json', 'logistics', 'staffing+staff_hours.json'],
    twilioInbound:
      'First reply in session: numbered “Our Services” block then orchestrator/agent reply (two TwiML bubbles). menu/list → interactive picker. CARTHIRE_ALWAYS_PREPEND_SERVICES_BLOCK=1 prepends block before every agent reply.',
  });
});

function wantsServicesSheet(trimmedLc) {
  return MENU_TRIGGERS.has(trimmedLc);
}

function buildAgentInput(rawBody, listPick, buttonText) {
  const base = typeof rawBody === 'string' ? rawBody.trim() : '';
  if (!listPick) return base || '(empty)';
  const ctx = `[INTERACTIVE MENU] Guest chose CartHire line: "${listPick}". WhatsApp tapped label context: ButtonText="${buttonText ?? ''}" RawBody="${base}". Speak as CartHire’s specialist assistants; steer toward event date / location / headcount naturally.`;
  return ctx;
}

router.post('/', async (req, res) => {
  const from = req.body.From ?? '';
  const rawBody = req.body.Body ?? '';
  const buttonText = req.body.ButtonText ?? '';
  const trimmed = normalizeInboundText(rawBody);
  const trimmedLc = trimmed.toLowerCase();

  console.info('[CartHire] Inbound WhatsApp', { from, body: rawBody });

  try {
    await logLead({ from, body: rawBody });
  } catch (err) {
    console.error('[CartHire] Failed to persist lead (reply still sent)', err);
  }

  const session = getSession(from);
  const extraCandidates = [
    req.body.ButtonPayload,
    req.body.Items,
    req.body.ListId,
    req.body.ListTitle,
  ].filter((x) => typeof x === 'string' && x.length > 0);

  const listPick = resolveSelectionEnhanced(rawBody, buttonText, extraCandidates);
  if (listPick) session.focusedService = listPick;

  if (process.env.DEBUG_TWILIO_WEBHOOK === '1') {
    console.info('[CartHire] webhook:', { trimmed, listPick, keys: Object.keys(req.body) });
  }

  const twiml = new twilio.twiml.MessagingResponse();

  if (wantsServicesSheet(trimmedLc)) {
    delete session.focusedService;
    session.introServicesBlockSent = true;
    twiml.message(SERVICES_BLOCK_MESSAGE);
    twiml.message(
      'Interactive list arriving in the next bubble — tap a line if you prefer. Either way our agents interpret your replies.',
    );
    const xml = twiml.toString();
    res.type('text/xml').send(xml);
    void sendCartHireServicesListWhatsApp(from).catch(() => {});
    recordTurn(session, trimmed, '(menu keyword: services block + outbound picker)');
    return;
  }

  const agentBody = buildAgentInput(rawBody, listPick, buttonText);

  let reply;
  try {
    reply = await runOrchestrator({ from, body: agentBody, session });
  } catch (err) {
    console.error('[CartHire] Orchestrator failed:', err?.message || err);
    reply = fallbackWhatsAppReply();
  }

  const assistantTurn = [];
  if (ALWAYS_PREPEND_SERVICES_BLOCK || !session.introServicesBlockSent) {
    twiml.message(SERVICES_BLOCK_MESSAGE);
    if (!ALWAYS_PREPEND_SERVICES_BLOCK) session.introServicesBlockSent = true;
    assistantTurn.push(SERVICES_BLOCK_MESSAGE);
  }
  twiml.message(reply.slice(0, 1600));
  assistantTurn.push(reply.slice(0, 1600));

  res.type('text/xml').send(twiml.toString());

  recordTurn(
    session,
    listPick ? `${trimmed} [tap→${listPick}]` : trimmed,
    assistantTurn.join('\n\n---\n'),
  );
});

export default router;
