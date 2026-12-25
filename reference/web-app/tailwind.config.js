/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        lux: {
          black: '#080809',
          charcoal: '#111113',
          surface: '#18181b',
          card: '#1c1c20',
          gold: '#c9a227',
          'gold-light': '#e8c547',
          'gold-dim': '#a07c18',
          cream: '#f0ebe0',
          muted: '#8a8a95',
        },
      },
      fontFamily: {
        display: ['"Segoe UI"', 'system-ui', 'sans-serif'],
        body: ['"Segoe UI"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 40px rgba(201, 162, 39, 0.22)',
        'glow-sm': '0 0 20px rgba(201, 162, 39, 0.15)',
        card: '0 20px 50px rgba(0, 0, 0, 0.5)',
        deep: '0 32px 80px rgba(0,0,0,0.7)',
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        'float-delayed': 'float 6s ease-in-out 2s infinite',
        shimmer: 'shimmer 3s linear infinite',
        'pulse-slow': 'pulse 4s cubic-bezier(0.4,0,0.6,1) infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '200% center' },
          '100%': { backgroundPosition: '-200% center' },
        },
      },
    },
  },
  plugins: [],
}
