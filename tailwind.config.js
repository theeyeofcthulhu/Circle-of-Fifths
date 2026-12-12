/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        slate: {
          400: '#A0A9B6',
          500: '#8C96A4',
        },
        blue: {
          200: '#B8D9F3',
          300: '#8CC4F0',
          400: '#78B9EB',
          500: '#61AFEF',
        },
        emerald: {
          300: '#B5D99D',
          400: '#A6CE8D',
          500: '#98C379',
        },
      },
    },
  },
  plugins: [],
};
