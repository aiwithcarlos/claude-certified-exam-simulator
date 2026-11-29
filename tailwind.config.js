/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Every colour resolves to a CSS variable from docs/design-tokens.md,
      // so light/dark switching happens in CSS and never in React.
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-sunken': 'var(--surface-sunken)',
        text: 'var(--text)',
        'text-muted': 'var(--text-muted)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)',
        'accent-on': 'var(--accent-on)',
        'tint-selected': 'var(--tint-selected)',
        'tint-hover': 'var(--tint-hover)',
        border: 'var(--border)',
        'border-interactive': 'var(--border-interactive)',
        success: 'var(--success)',
        danger: 'var(--danger)',
        warning: 'var(--warning)',
        correct: 'var(--correct)',
        'correct-on': 'var(--correct-on)',
        'correct-tint': 'var(--correct-tint)',
        incorrect: 'var(--incorrect)',
        'incorrect-on': 'var(--incorrect-on)',
        'incorrect-tint': 'var(--incorrect-tint)',
        track: 'var(--track)',
      },
      borderRadius: { sm: 'var(--radius-sm)', md: 'var(--radius-md)', lg: 'var(--radius-lg)', pill: 'var(--radius-pill)' },
      boxShadow: { 1: 'var(--shadow-1)', 2: 'var(--shadow-2)' },
      maxWidth: { measure: 'var(--measure)' },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
