import { Link } from 'react-router-dom'
import { LogoMark } from '@/components/brand/LogoMark'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-brand-papel flex items-center justify-center p-4 text-brand-grafite">
      <div className="text-center">
        <LogoMark className="h-12 w-auto mx-auto mb-6" />
        <p className="text-sm tracking-[0.3em] uppercase text-brand-terracota font-semibold">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[0.2em] uppercase text-brand-grafite">
          Terreno não conectado
        </h1>
        <p className="mt-3 text-sm text-brand-grafite-muted">
          A página que você procura não existe ou foi movida.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center justify-center rounded-lg bg-brand-terracota px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-terracota-hover transition-colors shadow-2xs"
        >
          Voltar ao início
        </Link>
      </div>
    </div>
  )
}
