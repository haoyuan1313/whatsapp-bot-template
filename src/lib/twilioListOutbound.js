import twilio from 'twilio';

/** Twilio WhatsApp Sandbox outbound address (shared tester). */
const SANDBOX_WHATSAPP_E164 = '+14155238886';

const NO_CONTENT_SID_NUDGE =
  'Numbered services are in the bubbles above (or use the interactive list if it appears). Reply with an option name — our assistants handle the rest.';

export function cleanTwilioEnv(value) {
  if (value == null) return '';
  let s = String(value).trim();
  if (
    (s.startsWith('"') && s.endsWith('"') && s.length > 1) ||
    (s.startsWith("'") && s.endsWith("'") && s.length > 1)
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

export function looksLikeTwilioAccountSid(sid) {
  return /^AC[a-f0-9]{32}$/i.test(sid);
}

export function formatTwilioWhatsAppAddress(raw) {
  if (!raw) return '';
  const t = raw.trim();
  if (t.startsWith('whatsapp:')) return t;
  const num = t.startsWith('+') ? t : `+${t.replace(/^\+/, '')}`;
  return `whatsapp:${num}`;
}

export function outboundWhatsAppFromAddress() {
  const n = process.env.TWILIO_NUMBER?.trim();
  return formatTwilioWhatsAppAddress(n || SANDBOX_WHATSAPP_E164);
}

/**
 * Sends the Content list picker (if TWILIO_LIST_CONTENT_SID) else a short nudge (full numbered list is TwiML SERVICES_BLOCK_MESSAGE).
 */
export async function sendCartHireServicesListWhatsApp(toWhatsAppAddress) {
  const accountSid = cleanTwilioEnv(process.env.TWILIO_ACCOUNT_SID);
  const authToken = cleanTwilioEnv(process.env.TWILIO_AUTH_TOKEN);
  const contentSid = process.env.TWILIO_LIST_CONTENT_SID?.trim();

  if (!looksLikeTwilioAccountSid(accountSid) || !authToken) {
    console.warn('[CartHire] Cannot send services list — invalid Twilio credentials.');
    return;
  }

  const client = twilio(accountSid, authToken);
  const from = outboundWhatsAppFromAddress();

  try {
    if (contentSid) {
      await client.messages.create({
        from,
        to: toWhatsAppAddress,
        contentSid,
      });
    } else {
      await client.messages.create({
        from,
        to: toWhatsAppAddress,
        body: NO_CONTENT_SID_NUDGE,
      });
    }
  } catch (err) {
    console.error('[CartHire] Services list outbound failed:', err.message || err);
    try {
      await client.messages.create({
        from,
        to: toWhatsAppAddress,
        body: NO_CONTENT_SID_NUDGE,
      });
    } catch (err2) {
      console.error('[CartHire] Plain-text list fallback failed:', err2.message || err2);
    }
  }
}
