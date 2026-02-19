/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        camp: {
          forest: '#1e3a24',
          pine: '#2a5a34',
          meadow: '#3e6e48',
          sage: '#7fa88e',
          cream: '#f5eed8',
          bark: '#6b5630',
          sunset: '#d4873c',
          gold: '#e0a640',
          sky: '#5b8fa8',
          ember: '#c86520',
        },
      },
      fontFamily: {
        display: ['"Playfair Display"', 'serif'],
        body: ['"Source Sans 3"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}