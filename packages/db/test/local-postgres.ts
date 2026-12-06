/**
 * Finds a database the integration tests can use. Shared by vitest.config.ts
 * (to decide whether to run them) and global-setup.ts (to start one).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** The bin folder of a local PostgreSQL install, or null if there is none. */
export function findPgBinDir(): string | null {
  const candidates: string[] = [];
  try {
    candidates.push(
      execFileSync('pg_config', ['--bindir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(),
    );
  } catch {
    // no pg_config on PATH
  }
  if (existsSync('/usr/lib/postgresql')) {
    for (const v of readdirSync('/usr/lib/postgresql').sort().reverse())
      candidates.push(`/usr/lib/postgresql/${v}/bin`);
  }
  return candidates.find((d) => existsSync(join(d, 'initdb'))) ?? null;
}

/** Whether the PostgreSQL install in `bin` has PostGIS (the schema needs it). */
function hasPostgis(bin: string): boolean {
  try {
    const share = execFileSync(join(bin, 'pg_config'), ['--sharedir'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return existsSync(join(share, 'extension', 'postgis.control'));
  } catch {
    return false;
  }
}

/**
 * Why the database tests can't run here, or null if they can.
 * They can run when DATABASE_URL is set, or when a local PostgreSQL with
 * PostGIS is installed (a throwaway cluster is started from it).
 */
export function databaseUnavailableReason(): string | null {
  if (process.env.DATABASE_URL) return null;
  const bin = findPgBinDir();
  if (!bin) return 'no DATABASE_URL and no local PostgreSQL found';
  if (!hasPostgis(bin)) return `no DATABASE_URL and the local PostgreSQL (${bin}) has no PostGIS`;
  return null;
}
