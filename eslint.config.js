import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', '.amplify', 'amplify_outputs.json', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    // shared/ must stay pure: randomness is passed in, never Math.random; and no AWS
    // SDK / React / node-only imports (the receipt code has to run in the browser too).
    files: ['shared/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Pass a secure rng in instead.' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: ['@aws-sdk/*', 'aws-amplify*', 'react*', 'node:*', 'fs', 'crypto'],
        },
      ],
    },
  },
  {
    // Backend function code: a stray console.log is a privacy risk — use the log() helper,
    // which strips recipient ids (technical-plan.md §8).
    files: ['amplify/functions/**/*.ts'],
    rules: {
      'no-console': 'error',
    },
  },
  {
    files: ['amplify/functions/_common/log.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['amplify/functions/**/*.ts', 'shared/**/*.ts', 'tests/**/*.ts'],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.app.json', './tsconfig.test.json', './amplify/tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
    },
  },
);
