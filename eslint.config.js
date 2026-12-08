// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'admin/**'],
  },
  {
    // Edge Functions run on Deno: `npm:` specifiers and `.ts` import paths are valid there.
    files: ['supabase/functions/**/*.ts'],
    rules: { 'import/no-unresolved': ['error', { ignore: ['^npm:', '\\.ts$'] }] },
  },
]);
