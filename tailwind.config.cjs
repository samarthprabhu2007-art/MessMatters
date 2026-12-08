module.exports = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#163B33',
        accent: '#FF8A3D',
        tint: '#EAF4EF',
        positive: '#2E9E6B',
        negative: '#D64545',
        ink: '#222222',
      },
      fontFamily: { sans: ['Inter Variable', 'Inter', 'system-ui', 'sans-serif'] },
    },
  },
}
