/** @type {import('tailwindcss').Config} */
export default {
  content: [
  "./index.html",
  "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#F2F5FB',
        ink: '#16202E',
        muted: '#5B6578',
        subtle: '#8A94A8',
        line: { DEFAULT: '#E1E7F2', strong: '#C9D2E3' },
        accent: { DEFAULT: '#3560C8', hover: '#2B50A9', soft: '#E9F0FD' },
        violet: { DEFAULT: '#6A4DC4', soft: '#F0ECFB' },
        teal: { DEFAULT: '#0E7C86', soft: '#E1F3F4' },
        ok: { DEFAULT: '#2A8060', soft: '#E5F4EC' },
        warn: { DEFAULT: '#A8630A', soft: '#FDF0D9' },
        crit: { DEFAULT: '#B3261E', soft: '#FBECEA' },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};