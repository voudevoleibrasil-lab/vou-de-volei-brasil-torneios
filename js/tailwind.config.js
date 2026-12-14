/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Cores e fontes do Tailwind (carregado pelo CDN em index.html), no padrão visual do site Vou de Vôlei Brasil.
 */
tailwind.config = {
  theme: {
    extend: {
      colors: {
        navy: { 50: '#eef4fb', 100: '#d7e5f5', 200: '#aecbeb', 400: '#3f74b5', 600: '#0a4d94', 700: '#074384', 800: '#063b74', 900: '#042b56', 950: '#021a35' },
        brand: { 50: '#ecfdf3', 100: '#d1fadf', 200: '#a6f0c2', 400: '#3cc774', 500: '#1fae58', 600: '#16954a', 700: '#13793e' },
        sun: { 100: '#fef9c3', 300: '#fde047', 400: '#facc15', 500: '#eab308' },
        ink: { 400: '#7b8798', 500: '#5b6779', 600: '#465263', 700: '#2f3a4a', 900: '#0f1a2b' }
      },
      fontFamily: {
        display: ['Outfit', 'system-ui', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        card: '0 1px 2px rgba(6,59,116,.04), 0 8px 24px -12px rgba(6,59,116,.18)',
        pop: '0 18px 40px -18px rgba(6,59,116,.45)'
      }
    }
  }
};
