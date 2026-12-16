import type { Config } from 'tailwindcss'

export default {
  content: [
    './index.html',
    './src/**.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-paper)',
        fg: 'var(--color-ink)',
      },
    },
  },
  plugins: [],
} satisfies Config