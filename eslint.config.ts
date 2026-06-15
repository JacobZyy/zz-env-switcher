import antfu from '@antfu/eslint-config'

export default antfu({
  formatters: true,
  react: true,
  ignores: [
    '.omc/**',
    '.codegraph/**',
    'references/**',
    'dist/**',
    'public/**',
    'node_modules/**',
    'src-tauri/target/**',
    'src-tauri/gen/**',
    'coverage/**',
    'test-results/**',
    'playwright-report/**',
  ],
}).append({
  rules: {
    'no-console': 'warn',
  },
})
