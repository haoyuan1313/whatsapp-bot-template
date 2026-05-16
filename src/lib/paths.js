import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Project root (next to package.json), independent of process.cwd(). */
export const PROJECT_ROOT = path.join(__dirname, '..', '..');
