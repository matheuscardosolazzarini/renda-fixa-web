const { defineConfig, globalIgnores } = require('eslint/config');
const angular = require('angular-eslint');
const tseslint = require('typescript-eslint');
const boundaries = require('eslint-plugin-boundaries');
const eslintConfigPrettier = require('eslint-config-prettier/flat');

/** As duas regras que recusam os armazenamentos do navegador (D-18), por qualquer caminho. */
const forbidStorages = (storages) => ({
  'no-restricted-globals': ['error', ...storages.map((name) => ({ name, message: STORAGE_MESSAGE }))],
  'no-restricted-properties': ['error', ...storages.map((property) => ({ property, message: STORAGE_MESSAGE }))],
});
const STORAGE_MESSAGE =
  'O app não grava nada no navegador (D-18). A única exceção é a preferência em core/preferences/hidden-amounts.ts.';

module.exports = defineConfig([
  globalIgnores([
    'dist/**',
    'coverage/**',
    '.angular/**',
    'openapi/**',
    'src/app/api/schema.ts',
    'src/app/api/auth-schema.ts',
    'storybook-static/**',
    'playwright-report/**',
    'test-results/**',
  ]),

  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.strictTypeChecked, angular.configs.tsRecommended],
    languageOptions: {
      parserOptions: {
        project: [
          './tsconfig.app.json',
          './tsconfig.spec.json',
          './.storybook/tsconfig.json',
          './.storybook/tsconfig.typecheck.json',
          './e2e/tsconfig.json',
        ],
        tsconfigRootDir: __dirname,
      },
    },
    plugins: { boundaries },
    settings: {
      'import/resolver': {
        node: { extensions: ['.ts'] },
      },
      'boundaries/files': [
        { pattern: ['src/main.ts', 'src/app/app*.ts'], category: 'app' },
        { pattern: ['.storybook/**', 'e2e/**', 'playwright.config.ts'], category: 'tooling' },
      ],
      'boundaries/elements': [
        { type: 'feature', pattern: 'src/app/features/*', capture: ['name'] },
        { type: 'core', pattern: 'src/app/core' },
        { type: 'shared', pattern: 'src/app/shared' },
        { type: 'api', pattern: 'src/app/api' },
      ],
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@angular-eslint/component-selector': [
        'error',
        { type: ['element', 'attribute'], prefix: 'rf', style: 'kebab-case' },
      ],
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'rf', style: 'camelCase' }],
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            {
              from: { file: { categories: 'app' } },
              allow: { to: { file: { categories: 'app' } } },
            },
            {
              from: { file: { categories: 'app' } },
              allow: { to: { element: { type: ['core'] } } },
            },
            {
              from: { file: { categories: 'app' } },
              allow: { to: { element: { type: 'feature' }, file: { path: '**/*.routes.ts' } } },
            },
            {
              from: { element: { type: 'feature' } },
              allow: { to: { element: { type: ['core', 'shared', 'api'] } } },
            },
            {
              from: { element: { type: 'feature', captured: { name: '*' } } },
              allow: { to: { element: { type: 'feature', captured: { name: '{{ from.captured.name }}' } } } },
            },
            {
              from: { element: { type: 'core' } },
              allow: { to: { element: { type: ['core', 'shared', 'api'] } } },
            },
            {
              from: { element: { type: 'shared' } },
              allow: { to: { element: { type: 'shared' } } },
            },
            {
              from: { file: { categories: 'tooling' } },
              allow: { to: { file: { categories: 'tooling' } } },
            },
            {
              from: { file: { categories: 'tooling' } },
              allow: { to: { element: { type: 'shared' } } },
            },
          ],
        },
      ],
      'boundaries/no-unknown-dependencies': 'error',
      'boundaries/no-unknown-files': 'error',
    },
  },

  // D-18: nada da sessão nem da carteira fica em armazenamento do navegador. Os testes podem lê-los para conferir que
  // estão vazios.
  {
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.spec.ts'],
    rules: forbidStorages(['localStorage', 'sessionStorage', 'indexedDB']),
  },
  // A preferência "Esconder valores" (W9). Este bloco troca o de cima por inteiro no arquivo dela, então repete o que
  // continua proibido.
  {
    files: ['src/app/core/preferences/hidden-amounts.ts'],
    rules: forbidStorages(['sessionStorage', 'indexedDB']),
  },

  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
  },

  eslintConfigPrettier,
]);
