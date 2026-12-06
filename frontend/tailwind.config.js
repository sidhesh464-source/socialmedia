/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        navy: {
          950: '#050c1a',
          900: '#0a1628',
          800: '#0f213d',
          700: '#163056',
        },
        electric: {
          500: '#2563eb',
          400: '#3b82f6',
          300: '#60a5fa',
        },
        cyancloud: {
          500: '#06b6d4',
          400: '#22d3ee',
        },
      },
    },
  },
  plugins: [],
};
