/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f3ff',
          100: '#e1e7fe',
          200: '#c8d4fe',
          300: '#a3b7fd',
          400: '#7992fc',
          500: '#4f68f3',
          600: '#3949e6',
          700: '#2b36cd',
          800: '#262ea7',
          900: '#242a85',
          950: '#15174e',
        },
      },
      fontFamily: {
        sans: ['Outfit', 'Inter', 'sans-serif'],
      },
      backdropBlur: {
        xs: '2px',
      }
    },
  },
  plugins: [],
}
