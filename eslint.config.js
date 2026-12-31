import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/**', '.build/**', '.venv/**'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: globals.browser },
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }] }
  },
  { files: ['test/**/*.js', 'eslint.config.js'], languageOptions: { globals: globals.node } }
];
