import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import { RATCHET_FILES, RATCHET_IGNORES, RATCHET_RULES, readRatchet } from './tools/display-ratchet.mjs';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      'docs/reference/**',
      // Klikací maketa: skripty stránky se sdílenými globálními názvy, ne kód programu.
      'docs/navrh-menu-nabytku/**',
      'docs/navrh-obsah/**',
      'docs/navrh-podhledy/**',
      '**/playwright-report/**',
      '**/test-results/**',
      // Pracovní kopie jiných sessions (worktree) mají vlastní kontrolu.
      '.claude/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      // Funkce cíl do 50 řádků (základ 33); varování, ne chyba.
      'max-lines-per-function': ['warn', { max: 50, skipBlankLines: true, skipComments: true }],
      // Proměnné začínající „_“ jsou záměrně nepoužité (vynechání vlastnosti z objektu).
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Jádro: bez DOM a bez API prohlížeče či disku (základy 9, 13).
    files: ['packages/core/**/*.ts', 'packages/ifc/src/**/*.ts'],
    rules: {
      // Vzorce šablon i jiná data od AI se nikdy nespouští jako program (navrh-p2b-sablony 5).
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-globals': [
        'error',
        ...['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch'].map(
          (name) => ({
            name,
            message: 'Jádro nesmí volat API prohlížeče (základ 13), použij rozhraní Platform.',
          }),
        ),
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['node:*', 'fs', 'path', 'preact', 'preact/*'],
              message: 'Jádro je bez DOM, disku a UI (základy 9, 13).',
            },
          ],
        },
      ],
    },
  },
  {
    // Ráčna nastavení zobrazení (NZ1): generátory kresby nevolí pero ani typ čáry a nevětví podle
    // podrobnosti – patří to do katalogu položek kresby. Dnešní místa jsou v tools/display-ratchet.json
    // (smí jen ubývat, hlídá tools/display-ratchet.test.mjs); kdekoli jinde je to chyba.
    files: RATCHET_FILES,
    ignores: [...RATCHET_IGNORES, ...Object.keys(readRatchet())],
    rules: { 'no-restricted-syntax': ['error', ...RATCHET_RULES] },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
  },
  {
    // Zpět / Znovu jen přes sezení (revize 60-2): pravidla (hranice úprav skupiny a dialogů, rozdělaný
    // nástroj) jsou na jednom místě v session/history.ts. Testy smějí volat editor přímo.
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: ['apps/web/src/session/history.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.property.name=/^(undo|redo)$/]:matches([callee.object.property.name='editor'], [callee.object.name='editor'])",
          message: 'Zpět / Znovu volej přes sezení: s.undo() / s.redo() (session/history.ts, revize 60-2).',
        },
      ],
    },
  },
  {
    files: ['**/*.test.ts', '**/*.spec.ts', '**/e2e/**/*.ts'],
    rules: { 'max-lines-per-function': 'off', '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    // Most k AI (etapa K0): jediné místo mimo aplikaci, které smí na disk (soubor projektu zadaný klientem).
    files: ['packages/mcp/**/*.{ts,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['tools/**/*.mjs', '*.config.{js,ts}', 'apps/*/*.config.ts'],
    languageOptions: { globals: globals.node },
  },
  prettier,
);
