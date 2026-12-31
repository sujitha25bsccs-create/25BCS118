/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Primary Ocean Blue palette (mapped to both `ocean` and `aqua` for clean consistency)
        aqua: {
          50: '#f0f9ff',
          100: '#dff2fe',
          200: '#b9e5fc',
          300: '#7ad0f8',
          400: '#35b7f1',
          500: '#0b9bdd',
          600: '#027bbd',
          700: '#036299',
          800: '#07527d',
          900: '#0b4468',
          950: '#062b44',
        },
        ocean: {
          50: '#f0f9ff',
          100: '#dff2fe',
          200: '#b9e5fc',
          300: '#7ad0f8',
          400: '#35b7f1',
          500: '#0b9bdd',
          600: '#027bbd',
          700: '#036299',
          800: '#07527d',
          900: '#0b4468',
          950: '#062b44',
        },
        // Fresh Light Green / Seafoam Mint accent palette
        mint: {
          50: '#f0fdf5',
          100: '#dcfce9',
          200: '#bbf7d4',
          300: '#86efb2',
          400: '#4ade88',
          500: '#22c567',
          600: '#16a352',
          700: '#158042',
          800: '#166537',
          900: '#14532f',
        },
        navy: {
          800: '#0d2c42',
          900: '#082032',
          950: '#051523',
        },
      },
      boxShadow: {
        soft: '0 6px 24px -6px rgba(2, 123, 189, 0.10), 0 2px 6px -2px rgba(2, 123, 189, 0.05)',
        card: '0 4px 20px -4px rgba(3, 98, 153, 0.07), 0 1px 3px 0 rgba(3, 98, 153, 0.04)',
        glow: '0 8px 20px -6px rgba(2, 123, 189, 0.35)',
        mint: '0 8px 20px -6px rgba(34, 197, 103, 0.32)',
      },
    },
  },
  plugins: [],
};
