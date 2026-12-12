/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        obsidian: '#0E1012',
        slateink: '#16191D',
        slatehover: '#1D2127',
        hairline: '#262B32',
        amberlamp: '#D99B43',
        parchment: '#EDE6D8',
        ash: '#9499A3',
        crimson: '#C84B4B',
        sage: '#5A9E78',
        plum: '#8E6BA8',
      },
      fontFamily: {
        serif: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
