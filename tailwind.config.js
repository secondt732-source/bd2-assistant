/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bd2: {
          bg: '#0c0e14',
          surface: '#151924',
          card: '#1b2030',
          border: '#2a3146',
          gold: '#eab308',
          amber: '#f59e0b',
          accent: '#6366f1',
        },
      },
    },
  },
  plugins: [],
};
