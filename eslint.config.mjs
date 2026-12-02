import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

// eslint-config-next 16 ships native flat configs, so they are spread directly
// (the FlatCompat shim used by older templates fails with this version).
const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      '@typescript-eslint/ban-ts-comment': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'after-used',
          ignoreRestSiblings: false,
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^(_|ignore)',
        },
      ],
      // Component styles are global partials with readable class names (README > Styling). CSS
      // Modules would bring back generated class names such as `csZEva_fieldRow`.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['*.module.scss', '*.module.sass', '*.module.css'],
              message:
                'Use a global partial next to the component, loaded from src/styles/site.scss, with readable class names (README > Styling).',
            },
          ],
        },
      ],
    },
  },
  {
    // Build output, and files Payload generates (types, schema, `migrate:create` migrations).
    ignores: [
      '.next/',
      'src/payload-types.ts',
      'src/payload-generated-schema.ts',
      'src/migrations/',
    ],
  },
]

export default eslintConfig
