import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0B57D0',
          hover: '#1D4ED8',
          soft: '#EFF6FF',
        },
        verified: {
          DEFAULT: '#16A34A',
          soft: '#F0FDF4',
        },
        surface: {
          canvas: '#F8FAFC',
          card: '#FFFFFF',
          ink: '#0F172A',
          muted: '#475569',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
} satisfies Config;
