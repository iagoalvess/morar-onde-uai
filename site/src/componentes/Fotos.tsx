import { useEffect, useRef, useState } from 'react'
import { FOTOS } from '../lib/fotos.ts'

/** WebP e JPEG, com recorte de celular abaixo de 480 px (540 px nas fotos grandes). */
export function Imagem({ i, grande = false }: { i: number; grande?: boolean }) {
  const f = FOTOS[i]!
  const base = '/fotos/' + f.arquivo
  const mq = `(max-width:${grande ? 540 : 480}px)`
  return (
    <picture>
      <source media={mq} type="image/webp" srcSet={base + '-celular.webp'} />
      <source media={mq} type="image/jpeg" srcSet={base + '-celular.jpg'} />
      <source type="image/webp" srcSet={base + '.webp'} />
      <img src={base + '.jpg'} alt={grande ? '' : f.nome} loading={grande ? undefined : 'lazy'} />
    </picture>
  )
}

/** Ícone ⓘ que abre o crédito por toque, mouse ou foco do teclado. */
export function Credito({ i }: { i: number }) {
  const f = FOTOS[i]!
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAberto(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !ref.current?.contains(document.activeElement)) return
      setAberto(false)
      ;(document.activeElement as HTMLElement).blur()
    }
    document.addEventListener('click', fora)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('click', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [aberto])
  return (
    <div ref={ref} className={'attr' + (aberto ? ' shown' : '')}>
      <button
        type="button"
        className="info"
        aria-label="Crédito da foto"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
      >
        <svg viewBox="0 0 18 18" width="18" height="18" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="7.75" stroke="currentColor" strokeWidth="1.35" />
          <circle cx="9" cy="5.65" r="1" fill="currentColor" />
          <path d="M9 8.4v4.15" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      </button>
      <span>
        <a href={f.url} target="_blank" rel="noreferrer">
          {f.nome}
        </a>{' '}
        · {f.autor} ·{' '}
        {f.licenca === 'pd' ? (
          'Domínio público'
        ) : (
          <a href={`https://creativecommons.org/licenses/${f.licenca}/`} target="_blank" rel="noreferrer">
            CC {f.licenca.replace('/', ' ').toUpperCase()}
          </a>
        )}
      </span>
    </div>
  )
}
