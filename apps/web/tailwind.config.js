/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cricket: {
          pitch: '#1b4332',
          grass: '#2d6a4f',
          ball: '#9d0208',
          leather: '#d90429',
          gold: '#d4af37',
          cream: '#fdfbf7'
        }
      }
    },
  },
  plugins: [],
};
