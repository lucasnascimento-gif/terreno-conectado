/* Tailwind config for the frontend react app. This is where the app theme should be defined: https://v2.tailwindcss.com/docs/configuration. */
import type { Config } from 'tailwindcss'
import animatePlugin from 'tailwindcss-animate'
import typographyPlugin from '@tailwindcss/typography'
import aspectRatioPlugin from '@tailwindcss/aspect-ratio'

/* ============================================================
   Terreno Conectado
   Paleta oficial da marca:
   - Fundo geral: #D6CFC0 (bege escuro)
   - Cards e superfícies: #E5E0D5 (destaque sobre o fundo)
   - Preto sólido: #1C1C1C (sidebar, botões primários, cabeçalhos de tabela e títulos)
   - Terracota: #B4552D (apenas destaque: links, badges, estados ativos, focos)

   Remapeamento:
   As paletas de cinza (slate, gray, zinc, stone, neutral) são
   calibradas na escala quente de contraste (superfície #E5E0D5,
   fundo #D6CFC0 e texto #1C1C1C).
   ============================================================ */

const tc = (hex: string) => ({ DEFAULT: hex })

const neutrals: Record<string, string> = {
  50: '#EFEBE2',
  100: '#E5E0D5', // Cards / Superfícies
  200: '#D6CFC0', // Fundo geral Bege Escuro
  300: '#C2BAAA',
  400: '#9E9685',
  500: '#756D5F',
  600: '#544D42',
  700: '#38332B',
  800: '#26221C',
  900: '#1C1C1C', // Preto / Grafite sólido
  950: '#121212',
}

const terracotaAction: Record<string, string> = {
  50: '#FAF1ED',
  100: '#F3E1DA',
  200: '#E8C5B8',
  300: '#D7A28F',
  400: '#C5785B',
  500: '#B4552D', // Terracota oficial
  600: '#A14A24', // Hover
  700: '#873B1B', // Active
  800: '#6D2D14',
  900: '#4D1D0B',
  950: '#311105',
}

export default {
  darkMode: ['class'],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  prefix: '',
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1400px',
      },
    },
    extend: {
      fontFamily: {
        sans: ['Inter var', 'SF Pro Display', 'Inter', 'system-ui', 'sans-serif'],
        display: ['SF Pro Display', 'Inter var', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          primary: 'hsl(var(--sidebar-primary))',
          'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
          accent: 'hsl(var(--sidebar-accent))',
          'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
          border: 'hsl(var(--sidebar-border))',
          ring: 'hsl(var(--sidebar-ring))',
        },
        chart: {
          1: 'hsl(var(--chart-1))',
          2: 'hsl(var(--chart-2))',
          3: 'hsl(var(--chart-3))',
          4: 'hsl(var(--chart-4))',
          5: 'hsl(var(--chart-5))',
        },

        /* ---- Paleta oficial da marca ---- */
        brand: {
          papel: tc('#D6CFC0'), // Fundo geral bege escuro
          'papel-light': tc('#E5E0D5'), // Cards e superfícies
          'papel-card': tc('#E5E0D5'),
          'papel-dark': tc('#C5BDAC'),
          bege: tc('#D6CFC0'),
          surface: tc('#E5E0D5'),
          preto: tc('#1C1C1C'),
          grafite: tc('#1C1C1C'),
          'grafite-muted': tc('#5C564B'),
          terracota: tc('#B4552D'),
          'terracota-hover': tc('#9C4522'),
          'terracota-active': tc('#873B1B'),
          'terracota-light': tc('#FAF1ED'),
          line: 'rgba(28, 28, 28, 0.14)',
          'line-strong': 'rgba(28, 28, 28, 0.26)',

          /* Aliases de compatibilidade */
          bg: tc('#D6CFC0'),
          raised: tc('#E5E0D5'),
          inset: tc('#CBC4B4'),
          ivory: tc('#1C1C1C'),
          muted: tc('#5C564B'),
          orange: tc('#B4552D'),
          'orange-hover': tc('#9C4522'),
          amber: tc('#B4552D'),
        },

        /* ---- Remapeamento das paletas usadas no código legado ---- */
        slate: neutrals,
        gray: neutrals,
        zinc: neutrals,
        stone: neutrals,
        neutral: neutrals,
        white: { DEFAULT: '#E5E0D5' },
        black: { DEFAULT: '#1C1C1C' },
        blue: terracotaAction,
        indigo: terracotaAction,
        sky: terracotaAction,
        cyan: terracotaAction,
        violet: terracotaAction,
        purple: terracotaAction,
        fuchsia: terracotaAction,
        emerald: {
          50: '#F0F9F3',
          100: '#DCF1E2',
          200: '#BCE4C7',
          300: '#94D2A5',
          400: '#5EBA78',
          500: '#3D9E59',
          600: '#2E8045',
          700: '#256537',
          800: '#1F502D',
          900: '#1A4226',
          950: '#0E2415',
        },
        green: {
          50: '#F0F9F3',
          100: '#DCF1E2',
          200: '#BCE4C7',
          300: '#94D2A5',
          400: '#5EBA78',
          500: '#3D9E59',
          600: '#2E8045',
          700: '#256537',
          800: '#1F502D',
          900: '#1A4226',
          950: '#0E2415',
        },
        red: {
          50: '#FEF2F2',
          100: '#FEE2E2',
          200: '#FECACA',
          300: '#FCA5A5',
          400: '#F87171',
          500: '#EF4444',
          600: '#DC2626',
          700: '#B91C1C',
          800: '#991B1B',
          900: '#7F1D1D',
          950: '#450A0A',
        },
        rose: {
          50: '#FFF1F2',
          100: '#FFE4E6',
          200: '#FECDD3',
          300: '#FDA4AF',
          400: '#FB7185',
          500: '#F43F5E',
          600: '#E11D48',
          700: '#BE123C',
          800: '#9F1239',
          900: '#881337',
          950: '#4C0519',
        },
        yellow: {
          50: '#FEFCE8',
          100: '#FEF9C3',
          200: '#FEF08A',
          300: '#FDE047',
          400: '#FACC15',
          500: '#EAB308',
          600: '#CA8A04',
          700: '#A16207',
          800: '#854D0E',
          900: '#713F12',
          950: '#422006',
        },
        amber: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
          800: '#92400E',
          900: '#78350F',
          950: '#451A03',
        },
        orange: terracotaAction,
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      transitionProperty: {
        width: 'width',
        height: 'height',
      },
      boxShadow: {
        subtle: '0 1px 3px 0 rgba(28, 28, 28, 0.08), 0 1px 2px 0 rgba(28, 28, 28, 0.04)',
        elevation: '0 4px 20px rgba(28, 28, 28, 0.10)',
      },
      transitionTimingFunction: {
        apple: 'cubic-bezier(0.42, 0, 0.58, 1)',
      },
    },
  },
  plugins: [animatePlugin, typographyPlugin, aspectRatioPlugin],
} satisfies Config
