// Lint for the lab. The style follows AI Connect's own rules, so code moves between the two without a reformat:
// 2 spaces, single quotes, semicolons, trailing commas, 120 columns, strict equality, braces always.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

const STYLE_RULES = {
  eqeqeq: ['error', 'always'],
  curly: ['error', 'all'],
  semi: ['error', 'always'],
  quotes: ['error', 'single', { avoidEscape: true, allowTemplateLiterals: true }],
  'comma-dangle': ['error', 'always-multiline'],
  indent: ['error', 2, { SwitchCase: 1 }],
  'max-len': ['error', { code: 120, ignoreUrls: true, ignoreRegExpLiterals: true }],
  'max-lines': ['warn', { max: 600 }],
  'max-lines-per-function': ['warn', { max: 60, skipBlankLines: true, skipComments: true }],
  'max-params': ['warn', 4],
  'max-depth': ['warn', 4],
};

export default tseslint.config(
  { ignores: ['**/node_modules/**', '.next/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules, ...STYLE_RULES },
  },
);
