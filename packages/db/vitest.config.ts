import { defineConfig } from 'vitest/config';
import { databaseUnavailableReason } from './test/local-postgres.ts';

// Every test here runs against a real database. Without one, `pnpm test` skips
// them with a notice instead of failing, so the rest of the repo's tests still run.
// `pnpm test:db` (and CI) sets PAIRWISE_REQUIRE_DB=1: then a missing database fails.
const unavailable = databaseUnavailableReason();
const skip = unavailable !== null && process.env.PAIRWISE_REQUIRE_DB !== '1';

if (skip) {
  console.warn(
    `\n⚠ Skipping @pairwise/db database tests: ${unavailable}.\n` +
      '  To run them: install PostgreSQL 16 + PostGIS, or set DATABASE_URL (see .env.example).\n',
  );
}

export default defineConfig({
  test: skip
    ? { include: [], passWithNoTests: true }
    : {
        globalSetup: ['./test/global-setup.ts'],
        testTimeout: 20_000,
        hookTimeout: 120_000,
      },
});
