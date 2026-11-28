/** @type {import('tailwindcss').Config} */
module.exports = {
  content: { relative: true, files: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ] },
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f2f7f4',
          100: '#e1ede7',
          200: '#c5dcce',
          300: '#9ec1ae',
          400: '#72a188',
          500: '#4f8369',
          600: '#3c6853',
          700: '#325344',
          800: '#2a4438',
          900: '#1b2d25',
          950: '#0d1813',
        },
        ivory: {
          50: '#fdfdfb',
          100: '#faf8f4',
          200: '#f5f2ea',
          300: '#ede8dc',
          400: '#ded5c1',
          500: '#c9bca0',
        },
        charcoal: {
          800: '#1e2322',
          900: '#151918',
          950: '#0c0f0e',
        },
        sage: {
          100: '#eef3ef',
          200: '#d7e4db',
          300: '#b8cec0',
          400: '#94b3a0',
          500: '#749782',
        },
        terracotta: {
          400: '#e07a5f',
          500: '#d96545',
          600: '#c25132',
          700: '#a33f25',
        }
      },
      fontFamily: {
        serif: ['Playfair Display', 'Georgia', 'serif'],
        sans: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
};
