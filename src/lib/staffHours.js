import { readFile, writeFile } from 'fs/promises';
import path from 'path';
import { PROJECT_ROOT } from './paths.js';

const FILE =
  process.env.STAFF_HOURS_PATH?.trim() || path.join(PROJECT_ROOT, 'staff_hours.json');

/**
 * @param {{
 *   from: string,
 *   workerName: string,
 *   hours: number,
 *   date: string,
 *   notes?: string
 * }} row
 */
export async function appendStaffHours(row) {
  let list = [];
  try {
    const raw = await readFile(FILE, 'utf8');
    list = JSON.parse(raw);
    if (!Array.isArray(list)) list = [];
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  list.push({
    loggedAt: new Date().toISOString(),
    from: row.from,
    workerName: row.workerName,
    hours: row.hours,
    date: row.date,
    notes: row.notes ?? '',
  });

  await writeFile(FILE, JSON.stringify(list, null, 2), 'utf8');
}
