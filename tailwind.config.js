/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Pretendard', 'Apple SD Gothic Neo', 'Malgun Gothic', 'system-ui', 'sans-serif'],
      },
      colors: {
        strength: { DEFAULT: '#6366f1', soft: '#eef2ff' },
        run: { DEFAULT: '#10b981', soft: '#ecfdf5' },
        rest: { DEFAULT: '#94a3b8', soft: '#f1f5f9' },
      },
    },
  },
  plugins: [],
}
