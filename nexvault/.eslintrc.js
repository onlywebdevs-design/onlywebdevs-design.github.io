'use strict';

module.exports = {
  env: { node: true, es2022: true, browser: false },
  extends: ['eslint:recommended'],
  parserOptions: { ecmaVersion: 2022, sourceType: 'commonjs' },
  rules: {
    'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    'no-var': 'error',
    'prefer-const': 'error',
    'eqeqeq': ['error', 'always'],
    'curly': 'error',
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    'strict': ['error', 'global'],
  },
  overrides: [
    {
      files: ['public/js/**/*.js'],
      env: { browser: true, node: false },
      globals: {
        gsap: 'readonly', ScrollTrigger: 'readonly',
        CHART_DATA: 'readonly', CURRENT_ASSET: 'readonly', CSRF: 'readonly',
        EventSource: 'readonly',
      },
      rules: { 'strict': 'off', 'no-unused-vars': 'warn' },
    },
    {
      files: ['tests/**/*.test.js'],
      env: { jest: true },
      rules: { 'no-console': 'off' },
    },
  ],
};
