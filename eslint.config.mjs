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
      // React Compiler readiness rules: no setState straight in an effect, no refs read or
      // written during render, nothing impure (Date.now()) in render. See DECISIONS.md #164 for
      // the patterns to use instead (useHydrated, useSavedLook, layout-effect refs).
      'react-hooks/set-state-in-effect': 'error',
      'react-hooks/refs': 'error',
      'react-hooks/purity': 'error',
      // Missing effect dependencies are usually bugs; the few deliberate ones say why.
      'react-hooks/exhaustive-deps': 'error',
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
