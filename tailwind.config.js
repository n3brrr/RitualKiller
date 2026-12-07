/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ritual: {
          black: '#0a0a0a',
          dark: '#121212',
          accent: '#22c55e',
          accentHover: '#4ade80',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Cinzel', 'serif'],
      },
      // One speed for transitions; progress bars use duration-300.
      transitionDuration: { DEFAULT: '200ms' },
      animation: {
        'fade-in': 'fadeIn 0.2s',
        'slide-in-left': 'slideInLeft 0.2s',
      },
      keyframes: {
        slideInLeft: {
          '0%': { opacity: '0', transform: 'translateX(-12px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
