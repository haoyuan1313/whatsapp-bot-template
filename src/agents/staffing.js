import { config } from '../config.js';
import { chatCompletion } from '../lib/openaiClient.js';
import { appendStaffHours } from '../lib/staffHours.js';
import { summarizeRecent } from '../lib/sessions.js';

/**
 * Expected machine-friendly form:
 * WORKER: <name> <hours> <YYYY-MM-DD> <optional notes>
 * Example: WORKER: Alex Lee 8.5 2026-06-14 Collins St wedding
 */
function parseWorkerStrict(content) {
  const rest = content.replace(/^\s*WORKER:\s*/i, '').trim();
  const iso = rest.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (!iso) return null;
  const date = iso[1];
  const beforeDate = rest.slice(0, iso.index).trim();
  const afterDate = rest.slice(iso.index + date.length).trim();

  const hoursMatch = beforeDate.match(/(\d+(?:\.\d+)?)\s*$/);
  if (!hoursMatch) return null;
  const hours = Number(hoursMatch[1]);
  const name = beforeDate.slice(0, hoursMatch.index).trim();
  if (!name || Number.isNaN(hours) || hours <= 0 || hours > 24) return null;

  return {
    workerName: name,
    hours,
    date,
    notes: afterDate,
  };
}

/**
 * @returns {Promise<string>}
 */
export async function handleWorkerMessage(fullText, { from, session }) {
  const strict = parseWorkerStrict(fullText);

  if (strict) {
    await appendStaffHours({
      from,
      workerName: strict.workerName,
      hours: strict.hours,
      date: strict.date,
      notes: strict.notes,
    });
    return `Logged: ${strict.workerName} — ${strict.hours}h on ${strict.date}. Thanks! (Saved to staff_hours.json)`;
  }

  if (!config.openaiApiKey.trim()) {
    return [
      'Staffing: could not parse that WORKER line.',
      'Use: WORKER: Full Name 8.5 2026-06-14 optional notes',
      'Example: WORKER: Alex Lee 8.5 2026-06-14 Collins St wedding',
    ].join('\n');
  }

  const system = `Extract worker hours from a CartHire WhatsApp line. The user message starts with WORKER:
Return ONLY JSON: {"workerName":string,"hours":number,"date":"YYYY-MM-DD","notes":string}
If impossible, return {"error":"reason"}`;

  const raw = await chatCompletion(
    [
      { role: 'system', content: system },
      { role: 'user', content: fullText },
    ],
    { json: true, maxTokens: 200, temperature: 0 },
  );

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return 'Staffing: could not parse worker entry. Use: WORKER: Name 8.5 2026-06-14 notes';
  }

  if (data.error || !data.workerName || data.hours == null || !data.date) {
    return 'Staffing: could not parse worker entry. Use: WORKER: Name 8.5 2026-06-14 notes';
  }

  await appendStaffHours({
    from,
    workerName: data.workerName,
    hours: Number(data.hours),
    date: data.date,
    notes: data.notes ?? '',
  });

  return `Logged: ${data.workerName} — ${data.hours}h on ${data.date}. Thanks!`;
}

/**
 * Non-WORKER staffing questions (router intent staffing).
 * @returns {Promise<string>}
 */
export async function handleStaffingGeneral(userText, session) {
  if (!config.openaiApiKey.trim()) {
    return [
      'Staffing: for check-in / hours use a line starting with WORKER:',
      'Format: WORKER: Your Name 8.5 2026-06-14 Venue or notes',
    ].join('\n');
  }

  const system = `You are the CartHire Staffing coordinator on WhatsApp. Be brief and clear.
Explain that hours should be submitted with prefix WORKER: and format WORKER: Name hours YYYY-MM-DD notes.
Never fabricate payroll outcomes; acknowledge and ask for missing fields.

Recent conversation:
${summarizeRecent(session)}`;

  return chatCompletion(
    [
      { role: 'system', content: system },
      { role: 'user', content: userText },
    ],
    { maxTokens: 400, temperature: 0.3 },
  );
}
