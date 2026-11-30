import nounsan from 'eslint-plugin-no-unsanitized';
import security from 'eslint-plugin-security';
import globals from 'globals';
export default [
  { files: ['**/*.js'], languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: globals.browser },
    plugins: { 'no-unsanitized': nounsan, security },
    rules: { ...security.configs.recommended.rules, 'no-unsanitized/method': 'error', 'no-unsanitized/property': 'error',
      'no-eval': 'error', 'no-implied-eval': 'error', 'no-new-func': 'error', 'no-script-url': 'error', 'no-undef': 'error', 'no-unused-vars': 'warn' } } ];
