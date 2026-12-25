import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        pastel: {
          bg: '#FFF8FA',
          card: '#FFFFFF',
          border: '#F5DDE5',
          primary: '#E87AA4',
          'primary-hover': '#D96592',
          soft: '#FCEAF0',
          text: '#2D2328',
          muted: '#7A636E',
        },
      },
      fontFamily: {
        sans: ['var(--font-be-vietnam)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(232, 122, 164, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
