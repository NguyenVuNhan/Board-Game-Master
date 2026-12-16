/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Ground and surfaces: violet-tinted near-black, separated by fill rather than borders.
        ground: '#121216',
        surface: '#1C1C24',
        raised: '#272731',
        line: '#33333F',
        ink: '#F4F4F5',
        muted: '#A1A1AA',
        // The one action colour. DEFAULT fills carry white text (>=5.7:1); ink is for text and icons on dark.
        accent: { DEFAULT: '#7C3AED', ink: '#B69CFF', deep: '#6D28D9' },
        // Status hues only where they mean something. ink = text on dark, deep = solid fill under white text.
        danger: { DEFAULT: '#EF4444', ink: '#F87171', deep: '#C81E1E' },
        good: { DEFAULT: '#22C55E', ink: '#4ADE80' },
        charm: { DEFAULT: '#EC4899', ink: '#F472B6', deep: '#BE185D' },
        gold: { DEFAULT: '#F5B83D', ink: '#FACC15' },
      },
      fontFamily: {
        display: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        lift: '0 12px 32px -8px rgba(0, 0, 0, 0.6)',
        glow: '0 8px 24px -6px rgba(124, 58, 237, 0.55)',
      },
    },
  },
  plugins: [],
};
