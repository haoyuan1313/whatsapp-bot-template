import { readFile, writeFile } from 'fs/promises';
import path from 'path';

const LEADS_FILE =
  process.env.LEADS_PATH?.trim() || path.join(process.cwd(), 'leads.json');

/**
 * Append inbound message metadata to leads.json (simulated CRM / lead log).
 * @param {{ from: string, body: string }} entry
 */
export async function logLead({ from, body }) {
  let list = [];
  try {
    const raw = await readFile(LEADS_FILE, 'utf8');
    list = JSON.parse(raw);
    if (!Array.isArray(list)) list = [];
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  list.push({
    receivedAt: new Date().toISOString(),
    from,
    body: body ?? '',
  });

  await writeFile(LEADS_FILE, JSON.stringify(list, null, 2), 'utf8');
}
