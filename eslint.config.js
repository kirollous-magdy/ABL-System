import eslint from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

const asWarnings = rules => Object.fromEntries(
  Object.entries(rules).map(([name, setting]) => [
    name,
    Array.isArray(setting) ? ['warn', ...setting.slice(1)] : 'warn',
  ]),
);

export default tseslint.config(
  {
    ignores: ['dist/**', 'publish_backend/**', 'backend/bin/**', 'backend/obj/**', 'scratch/**', '*.bak'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...asWarnings(eslint.configs.recommended.rules),
      ...asWarnings(tseslint.configs.recommended.at(-1).rules),
      ...asWarnings(reactHooks.configs.recommended.rules),
      'no-unused-vars': 'off',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['vite.config.ts', 'scripts/**/*.mjs', 'tests/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: asWarnings(eslint.configs.recommended.rules),
  },
);
