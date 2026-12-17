import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'rgb(var(--bg-rgb) / <alpha-value>)',
        surface: 'rgb(var(--surface-rgb) / <alpha-value>)',
        tint: 'rgb(var(--tint-rgb) / <alpha-value>)',
        card: {
          DEFAULT: 'rgb(var(--card-rgb) / <alpha-value>)',
          foreground: 'var(--text-primary)',
        },
        foreground: 'var(--text-primary)',
        secondary: {
          DEFAULT: 'rgb(var(--surface-rgb) / <alpha-value>)',
          foreground: 'var(--text-secondary)',
        },
        muted: {
          DEFAULT: 'rgb(var(--surface-rgb) / <alpha-value>)',
          foreground: 'var(--text-muted)',
        },
        primary: {
          DEFAULT: 'rgb(var(--accent-rgb) / <alpha-value>)',
          hover: 'var(--accent-hover)',
          pressed: 'var(--accent-pressed)',
          light: 'rgb(var(--accent-light-rgb) / <alpha-value>)',
          tint: 'rgb(var(--tint-rgb) / <alpha-value>)',
          foreground: 'var(--accent-fg)',
        },
        deep: {
          DEFAULT: 'rgb(var(--deep-blue-rgb) / <alpha-value>)',
          foreground: '#FFFFFF',
        },
        destructive: {
          DEFAULT: 'rgb(var(--deep-blue-rgb) / <alpha-value>)',
          foreground: '#FFFFFF',
        },
        border: 'var(--border-color)',
        'border-blue': 'var(--border-blue)',
        input: 'var(--border-blue)',
        ring: 'rgb(var(--accent-rgb) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        control: '12px',
        card: '16px',
        panel: '20px',
        lg: '12px',
        md: '10px',
        sm: '8px',
      },
      boxShadow: {
        soft: '0 10px 30px rgba(37, 99, 235, 0.12)',
        'soft-sm': '0 4px 14px rgba(37, 99, 235, 0.08)',
        panel: '0 16px 40px rgba(37, 99, 235, 0.12)',
      },
    },
  },
  plugins: [],
};

export default config;
