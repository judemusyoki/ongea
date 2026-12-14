import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

const config = defineConfig([
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '.claude/**',
      'coverage/**',
      'docs/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    rules: {
      'no-debugger': 'warn',

      // Never log credential material. A blanket `no-console` is not viable: the
      // server writes its structured log lines with console.log. This targets the
      // actual risk: passing anything token/secret/password/credential-shaped to
      // console.*
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.object.name='console'] Identifier[name=/(token|secret|password|credential|apikey)/i]",
          message: 'Do not log credential material. Remove the identifier from this console call.',
        },
        {
          selector:
            "CallExpression[callee.object.name='console'] MemberExpression[property.name=/(token|secret|password|credential|apikey)/i]",
          message: 'Do not log credential material. Remove the property from this console call.',
        },
      ],
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mts'],
    rules: {
      // Object shapes are written with `type`, never `interface`.
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  {
    // Local files are imported through the `@/` alias (or `@ongea/shared/...`),
    // never by relative path, even for a sibling in the same folder.
    files: ['server/src/**', 'shared/src/**', 'web/src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['./*', '../*'],
              message: 'Use the @/ alias (or @ongea/shared/...) instead of a relative import.',
            },
          ],
        },
      ],
    },
  },
  {
    // React: hooks are called unconditionally, and effects list what they read.
    files: ['web/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    // The capture worklet runs in the browser's audio thread, which has its own globals.
    files: ['web/public/capture-worklet.js'],
    languageOptions: {
      globals: {
        AudioWorkletProcessor: 'readonly',
        registerProcessor: 'readonly',
        sampleRate: 'readonly',
      },
    },
  },
  {
    // The hub hands out members only after a join, so the non-null assertions on
    // `session.member` there are deliberate.
    files: ['server/src/hub/**', '**/__tests__/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
])

export default config
