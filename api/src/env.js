import { config } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Always load the repo-root .env, regardless of cwd. `dotenv/config`
// defaults to `path.resolve(process.cwd(), '.env')`, but `npm run dev
// --workspace api` (what `npm run dev:api` at the repo root resolves to)
// runs with cwd set to this package's own folder -- so that default would
// silently look for api/.env (which doesn't exist) instead of the root one.
config({ path: path.resolve(__dirname, '..', '..', '.env') });
