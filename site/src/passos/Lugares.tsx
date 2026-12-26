import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { MAX_LUGARES } from '../lib/busca.ts'
import { sugerir } from '../lib/regras.ts'
import type { Lugar } from '../lib/tipos.ts'

type Props = {
  todos: Lugar[]
  escolhidos: Lugar[]
  mudar: (ids: number[]) => void
  seguir: () => void
  /** Prefixo dos ids, para a caixa flutuante não repetir os da principal. */
  prefixo?: string
}

// No celular (mesmo corte do CSS) o texto de exemplo longo não cabe ao lado da seta.
const telaCelular = () => matchMedia('(max-width: 720px)')
const ouvirTela = (f: () => void) => {
  const m = telaCelular()
  m.addEventListener('change', f)
  return () => m.removeEventListener('change', f)
}

/** Caixa "Onde você vai todo dia?": até três lugares como etiquetas; sugestões só ao digitar. */
export function Lugares({ todos, escolhidos, mudar, seguir, prefixo = '' }: Props) {
  const celular = useSyncExternalStore(
    ouvirTela,
    () => telaCelular().matches,
    () => false,
  )
  const [texto, setTexto] = useState('')
  const [opcoes, setOpcoes] = useState<Lugar[]>([])
  const [cursor, setCursor] = useState(-1)
  const [aviso, setAviso] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  const seta = useRef<HTMLButtonElement>(null)
  const ids = escolhidos.map((l) => l.id)

  const fechar = () => {
    setOpcoes([])
    setCursor(-1)
  }
  const sugerirPara = (t: string) => {
    const m = sugerir(todos, t, ids)
    setOpcoes(m)
    setCursor(-1)
    // Sem a lista ainda (rede lenta), não dá para dizer que o lugar não existe.
    setAviso(t.trim() && todos.length && !m.length ? 'Não encontramos esse lugar. Tente outro nome.' : '')
    return m
  }
  // Quem digitou antes de a lista chegar recebe as sugestões assim que ela chega.
  const vazia = !todos.length
  useEffect(() => {
    if (!vazia && campo.current?.value && campo.current === document.activeElement)
      sugerirPara(campo.current.value)
    // oxlint-disable-next-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps -- só quando a lista chega
  }, [vazia])
  const focar = () => setTimeout(() => (campo.current ?? seta.current)?.focus())
  const escolher = (i: number) => {
    const a = opcoes[i]
    if (!a) {
      if (escolhidos.length && !texto.trim()) return seguir()
      campo.current?.focus()
      setAviso('Digite um bairro, estação ou ponto conhecido.')
      return
    }
    if (escolhidos.length < MAX_LUGARES) mudar([...ids, a.id])
    setTexto('')
    setAviso('')
    fechar()
    focar()
  }
  const remover = (i: number) => {
    mudar(ids.filter((_, k) => k !== i))
    focar()
  }

  const teclar = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Backspace' && !texto && escolhidos.length) return remover(escolhidos.length - 1)
    if (e.key === 'Escape') return fechar()
    if (e.key === 'Enter') {
      e.preventDefault()
      return escolher(Math.max(cursor, 0))
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const m = opcoes.length ? opcoes : sugerirPara(texto)
    if (!m.length) return
    const desce = e.key === 'ArrowDown'
    const c = cursor < 0 ? (desce ? 0 : m.length - 1) : (cursor + (desce ? 1 : -1) + m.length) % m.length
    setCursor(c)
    document.getElementById(prefixo + 'option' + c)?.scrollIntoView({ block: 'nearest' })
  }

  const cabe = escolhidos.length < MAX_LUGARES
  return (
    <>
      <div className={'bar first' + (escolhidos.length ? ' com-lugares' : '')}>
        <div className="tokens">
          {escolhidos.map((l, i) => (
            <button
              key={l.id}
              type="button"
              className="chip"
              aria-label={'Remover ' + l.nome}
              title={l.nome}
              onClick={() => remover(i)}
            >
              <span className="nome">{l.nome}</span>
              <span aria-hidden="true">×</span>
            </button>
          ))}
          {cabe && (
            <input
              ref={campo}
              id={prefixo + 'query'}
              role="combobox"
              aria-label="Lugar que você frequenta"
              aria-autocomplete="list"
              aria-controls={prefixo + 'matches'}
              aria-expanded={opcoes.length > 0}
              aria-activedescendant={cursor >= 0 ? prefixo + 'option' + cursor : undefined}
              autoComplete="off"
              spellCheck={false}
              placeholder={
                escolhidos.length
                  ? 'Mais algum lugar?'
                  : celular
                    ? 'Trabalho ou faculdade'
                    : 'Trabalho, faculdade ou outro lugar da rotina'
              }
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value)
                sugerirPara(e.target.value)
              }}
              onKeyDown={teclar}
              onBlur={fechar}
            />
          )}
        </div>
        <div className="row">
          <button
            ref={seta}
            type="button"
            className="arrow blue"
            aria-label="Continuar"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              texto.trim()
                ? escolher(Math.max(0, cursor))
                : escolhidos.length
                  ? seguir()
                  : campo.current?.focus()
            }
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M3 12H21M13 4L21 12 13 20" />
            </svg>
          </button>
        </div>
      </div>
      {cabe && (
        <>
          <div
            id={prefixo + 'matches'}
            className="matches"
            role="listbox"
            aria-label="Lugares"
            hidden={!opcoes.length}
          >
            {opcoes.map((l, i) => (
              // O teclado fica no campo (setas, Enter, Esc); o clique é para mouse e toque.
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
              <div
                key={l.id}
                id={prefixo + 'option' + i}
                role="option"
                aria-selected={i === cursor}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => escolher(i)}
              >
                <span>{l.nome}</span>
                <small>{l.tipo}</small>
              </div>
            ))}
          </div>
          <div className="feedback" role="status">
            {aviso}
          </div>
        </>
      )}
    </>
  )
}
