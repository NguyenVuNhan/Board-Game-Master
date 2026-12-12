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
        // DEFAULT is the brand hue for borders/tints; ink is small text (>=4.5:1 on slateink and on /20 badges); deep is a solid fill that carries parchment text.
        crimson: { DEFAULT: '#C84B4B', ink: '#E37A7A', deep: '#A63A3A' },
        sage: { DEFAULT: '#5A9E78', ink: '#74B791' },
        plum: { DEFAULT: '#8E6BA8', ink: '#B092CC', deep: '#6F4F8A' },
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
