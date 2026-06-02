import antfu from '@antfu/eslint-config'

export default antfu({
  formatters: true,
  react: true,
  ignores: [
    '.omc/**',
    'references/**',
    'dist/**',
    'public/**',
    'node_modules/**',
  ],
}).append({
  rules: {
    'no-console': 'warn',
  },
})
