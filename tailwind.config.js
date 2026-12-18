/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        surface: {
          deep: '#0f0f10',
          base: '#141415',
          card: '#19191b',
          raised: '#232325',
        },
        ink: {
          primary: '#ededed',
          secondary: '#a1a1a6',
          muted: '#85858b',
        },
        accent: {
          DEFAULT: '#4cc38a',
          strong: '#10b981',
        },
        danger: '#e5484d',
        caution: '#e5a00d',
      },
      transitionTimingFunction: {
        'unslop': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
