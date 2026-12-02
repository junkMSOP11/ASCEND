/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0B0B0C',
        surface: '#141416',
        raised: '#1B1B1F',
        line: '#26262B',
        fg: '#F5F5F5',
        muted: '#A1A1AA',
        emerald: {
          300: '#6EE7B7', 400: '#34D399', 500: '#10B981', 600: '#059669', 700: '#047857',
        },
        danger: '#F87171',
        warn: '#FBBF24',
      },
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Barlow', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(16,185,129,.25), 0 8px 40px -12px rgba(16,185,129,.35)',
      },
      keyframes: {
        'fade-up': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: { 'fade-up': 'fade-up .35s ease-out both' },
    },
  },
  plugins: [],
}
