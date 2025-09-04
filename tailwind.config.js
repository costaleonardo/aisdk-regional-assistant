/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        'sans': ['var(--font-montserrat)', 'sans-serif'],
        'montserrat': ['var(--font-montserrat)', 'sans-serif'],
      },
      fontSize: {
        'heading-1': ['48px', '50px'],
        'heading-2': ['36px', '40px'],
        'heading-3': ['24px', '28px'],
        'heading-4': ['20px', '26px'],
        'heading-5': ['18px', '22px'],
        'body': ['16px', '26px'],
        'caption': ['12px', '16px'],
      },
      fontWeight: {
        'regular': '400',
        'medium': '500',
        'semibold': '600',
        'bold': '700',
      },
      colors: {
        // Primary Colors - Jade Green Palette
        'white': '#FFFFFF',
        'primary': {
          DEFAULT: '#007380',
          dark: '#005A66',
          light: '#009AAD',
          lighter: '#4DB8C7',
        },
        
        // Secondary Colors - Complementary Teal/Aqua
        'secondary': {
          100: '#20B2AA',
          80: '#4DC4BD',
          60: '#7AD5D0',
          40: '#A6E7E3',
          20: '#D3F8F6',
          10: '#E9FCFB',
        },
        
        // Accent Colors - Warm Complements
        'coral': {
          DEFAULT: '#FF6B5A',
          light: '#FFB5AD',
        },
        'amber': {
          DEFAULT: '#F59E0B',
          light: '#FDE68A',
        },
        'sage': {
          DEFAULT: '#8FBC8F',
          light: '#C7E9C7',
        },
        
        // Enhanced Gray Scale
        'gray': {
          50: '#FAFAFA',
          100: '#F5F5F5',
          200: '#E5E5E5',
          300: '#D4D4D4',
          400: '#A3A3A3',
          500: '#737373',
          600: '#525252',
          700: '#404040',
          800: '#262626',
          900: '#171717',
        },
        
        // Legacy Support
        'unifying-blue': '#007380',
        'jade-green': '#007380',
        'light-gray': '#F5F5F5',
        'text-gray': '#262626',
      }
    },
  },
  plugins: [],
}