import { useEffect, useState } from 'react'
import { Credito, Imagem } from './Fotos.tsx'

export const NO_CARROSSEL = 4

/** As quatro fotos de fundo da caixa principal, com crédito da que aparece. */
export function Fundo({ atual }: { atual: number }) {
  return (
    <>
      {Array.from({ length: NO_CARROSSEL }, (_, i) => (
        <div key={i} className={'bgshot' + (i === atual ? ' visible' : '')}>
          <Imagem i={i} grande />
        </div>
      ))}
      <Credito i={atual} />
    </>
  )
}

const seta = (d: string) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const reduzir = () => matchMedia('(prefers-reduced-motion: reduce)')

/** Controles pequenos abaixo da foto. Começa tocando (troca a cada 6,5 s), menos para quem pediu menos movimento. */
export function Controles({ atual, mudar }: { atual: number; mudar: (i: number) => void }) {
  const [tocando, setTocando] = useState(() => !reduzir().matches)
  const passar = (d: number) => mudar((atual + d + NO_CARROSSEL) % NO_CARROSSEL)

  useEffect(() => {
    if (!tocando) return
    const t = setInterval(() => {
      const parado =
        document.hidden ||
        document.querySelector(
          '.photo .attr:hover, .photo .attr:focus-within, .photo .attr.shown, dialog[open]',
        )
      if (!parado) mudar((atual + 1) % NO_CARROSSEL)
    }, 6500)
    return () => clearInterval(t)
  }, [tocando, atual, mudar])

  useEffect(() => {
    const m = reduzir()
    const parar = () => m.matches && setTocando(false)
    m.addEventListener('change', parar)
    return () => m.removeEventListener('change', parar)
  }, [])

  return (
    <div className="carousel">
      <button type="button" aria-label="Foto anterior" onClick={() => passar(-1)}>
        {seta('M10 3 5 8l5 5')}
      </button>
      <button
        type="button"
        aria-label={tocando ? 'Pausar fotos' : 'Retomar fotos'}
        onClick={() => setTocando(!tocando)}
      >
        {tocando ? (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <rect x="2" y="1.5" width="2.6" height="9" rx=".6" fill="currentColor" />
            <rect x="7.4" y="1.5" width="2.6" height="9" rx=".6" fill="currentColor" />
          </svg>
        ) : (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path
              d="M3 1.6v8.8a.6.6 0 0 0 .9.5l7-4.4a.6.6 0 0 0 0-1L3.9 1.1a.6.6 0 0 0-.9.5Z"
              fill="currentColor"
            />
          </svg>
        )}
      </button>
      <button type="button" aria-label="Próxima foto" onClick={() => passar(1)}>
        {seta('m6 3 5 5-5 5')}
      </button>
    </div>
  )
}
