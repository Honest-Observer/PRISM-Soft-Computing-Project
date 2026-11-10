/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        'ktas-1': '#DC2626',
        'ktas-2': '#EA580C',
        'ktas-3': '#D97706',
        'ktas-4': '#2563EB',
        'ktas-5': '#16A34A',
        'navy': '#1E3A8A',
        'slate-bg': '#F8FAFC',
      }
    }
  },
  plugins: []
}

