// One ESLint config for the whole repo (`pnpm lint`).
// - TypeScript rules everywhere.
// - Next.js, React and React Hooks rules for apps/web only.
// - eslint-config-prettier last: formatting is Prettier's job (`pnpm format`), not ESLint's.
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier/flat';
import tseslint from 'typescript-eslint';

const WEB = 'apps/web/**';

export default defineConfig([
  globalIgnores([
    '**/node_modules/**',
    '**/.next/**',
    '**/dist/**',
    '**/coverage/**',
    'apps/web/next-env.d.ts',
    'apps/web/public/**',
    'packages/db/src/supabase.types.ts', // generated
    'nrmp-directory/**',
    'supabase/functions/**', // Deno, with its own imports
  ]),

  ...tseslint.configs.recommended,

  // Next.js's own config (React, React Hooks, Next rules), scoped to the web app.
  ...nextVitals.map((c) => ({ ...c, files: c.files ?? [`${WEB}/*.{js,mjs,ts,tsx}`] })),
  {
    files: [`${WEB}/*.{js,mjs,ts,tsx}`],
    rules: {
      // App Router only: there is no pages/ directory for this rule to check.
      '@next/next/no-html-link-for-pages': 'off',
      // React Compiler readiness rules. They flag patterns that work today (setState in an
      // effect for hydration-safe reads, refs read during render, Date.now() in a server
      // render). Warnings for now; fix them when working in those files, then make them errors.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
    },
  },

  {
    rules: {
      // `_`-prefixed names are deliberately unused (placeholders, destructuring).
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },

  prettier,
]);
