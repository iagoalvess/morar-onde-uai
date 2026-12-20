import { useEffect, useRef, useState } from 'react'
import { Controles, Fundo } from '../componentes/Carrossel.tsx'
import {
  type Busca,
  MAX_PRIORIDADES,
  PRECO_INICIAL,
  MEIOS,
  PRECOS,
  PRIORIDADES,
  TEMPOS,
} from '../lib/busca.ts'
import { dinheiro } from '../lib/textos.ts'
import type { Lugar } from '../lib/tipos.ts'
import { Lugares } from './Lugares.tsx'

/** Como no america.gov: quando a caixa inicial sai da tela, uma igual fica fixa embaixo e leva de volta a ela.
 * Sem `alvo` (página de atualizações, que não tem a caixa inicial), fica sempre visível. */
export function CaixaFlutuante({
  alvo,
  children,
}: {
  alvo?: React.RefObject<HTMLDivElement | null>
  children: React.ReactNode
}) {
  const [fora, setFora] = useState(!alvo)
  useEffect(() => {
    const el = alvo?.current
    if (!el) return
    const obs = new IntersectionObserver(([e]) =>
      setFora(!e!.isIntersecting && e!.boundingClientRect.top < 0),
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [alvo])
  return (
    // inert enquanto escondida: fora do Tab e do leitor de tela
    <div className={'flutuante' + (fora ? ' visivel' : '')} inert={!fora}>
      {children}
    </div>
  )
}

export const ORDEM = ['lugares', 'meios', 'tempo', 'negocio', 'preco', 'prioridades', 'resultado'] as const
export type Passo = (typeof ORDEM)[number]
export const depois = (p: Passo) => ORDEM[ORDEM.indexOf(p) + 1] ?? 'resultado'
export const antes = (p: Passo) => ORDEM[Math.max(0, ORDEM.indexOf(p) - 1)]!

const TITULOS: Record<Exclude<Passo, 'resultado'>, string> = {
  lugares: 'Onde morar em BH?',
  meios: 'Como você se locomove?',
  tempo: 'Quanto tempo aceita de viagem?',
  negocio: 'Você quer alugar ou comprar?',
  preco: 'Quanto quer pagar?',
  prioridades: 'O que mais pesa?',
}

type Props = {
  passo: Exclude<Passo, 'resultado'>
  busca: Busca
  mudar: (m: Partial<Busca>) => void
  ir: (p: Passo) => void
  editando: boolean
  lugares: Lugar[]
  foto: number
  mudarFoto: (i: number) => void
}

// Linha deslizante do valor máximo. O índice 0 (sem limite) fica na ponta direita.
type Preco = { valores: readonly number[]; indice: number; mudar: (indice: number) => void }
function Preco({ valores, indice, mudar }: Preco) {
  const fim = valores.length - 1
  const v = valores[indice]
  const rotulo = v ? 'Até ' + dinheiro(v) : 'Sem limite'
  const pos = indice === 0 ? fim : indice - 1
  return (
    // --p: quanto da faixa fica preenchido (de branco) até a bolinha
    <div className="preco" style={{ '--p': (pos / fim) * 100 + '%' } as React.CSSProperties}>
      <output htmlFor="preco">{rotulo}</output>
      <input
        id="preco"
        type="range"
        min={0}
        max={fim}
        value={pos}
        aria-label="Valor máximo"
        aria-valuetext={rotulo}
        onChange={(e) => mudar(+e.target.value === fim ? 0 : +e.target.value + 1)}
      />
      <div className="pontas" aria-hidden="true">
        <span>{dinheiro(valores[1]!)}</span>
        <span>Sem limite</span>
      </div>
    </div>
  )
}

type Opcoes = { rotulos: readonly string[]; ativo: (k: number) => boolean; tocar: (k: number) => void }
function Opcoes({ rotulos, ativo, tocar }: Opcoes) {
  return (
    <div className="opts escolha">
      {rotulos.map((r, k) => (
        <button key={r} type="button" aria-pressed={ativo(k)} onClick={() => tocar(k)}>
          {r}
        </button>
      ))}
    </div>
  )
}

/** Alugar ou comprar: o fundo branco desliza até a escolha antes de seguir. */
function Negocio({
  busca,
  editando,
  escolher,
}: {
  busca: Busca
  editando: boolean
  escolher: (comprar: boolean) => void
}) {
  const [v, setV] = useState(editando ? +busca.comprar : -1)
  const tocar = (c: number) => {
    setV(c)
    setTimeout(() => escolher(c === 1), 380)
  }
  return (
    <div className="seg" data-v={v}>
      <i />
      <button type="button" aria-pressed={v === 0} onClick={() => tocar(0)}>
        Alugar
      </button>
      <button type="button" aria-pressed={v === 1} onClick={() => tocar(1)}>
        Comprar
      </button>
    </div>
  )
}

function Prioridades({ busca, mudar }: Pick<Props, 'busca' | 'mudar'>) {
  const [aviso, setAviso] = useState('')
  const p = busca.prioridades
  const tocar = (i: number) => {
    if (p.includes(i)) mudar({ prioridades: p.filter((v) => v !== i) })
    else if (p.length < MAX_PRIORIDADES) mudar({ prioridades: [...p, i] })
    else return setAviso('Retire uma escolha para incluir outra.')
    setAviso('')
  }
  return (
    <>
      <div className="opts">
        {PRIORIDADES.map((n, i) => (
          <button key={n} type="button" aria-pressed={p.includes(i)} onClick={() => tocar(i)}>
            {n}
          </button>
        ))}
      </div>
      <p role="status">{aviso || `${p.length} de ${MAX_PRIORIDADES}`}</p>
      <small>
        Para o dia a dia, procuramos mercados, padarias, farmácias e feiras. Para o silêncio, olhamos os bares
        e as casas de show por perto.
      </small>
    </>
  )
}

export function Passos({ passo, busca, mudar, ir, editando, lugares, foto, mudarFoto }: Props) {
  const pos = ORDEM.indexOf(passo)
  const seguinte = editando ? 'resultado' : depois(passo)
  const subs: Record<typeof passo, string> = {
    lugares: 'Compare bairros a partir da sua rotina.',
    meios: 'Pode marcar mais de um.',
    tempo: 'Até cada lugar que você escolheu.',
    negocio: 'A escolha muda como comparamos os preços.',
    preco: busca.comprar ? 'No total, pela compra.' : 'Por mês, de aluguel.',
    prioridades: 'Escolha de uma a três prioridades.',
  }

  let caixa: React.ReactNode
  if (passo === 'lugares')
    caixa = (
      <Lugares
        todos={lugares}
        escolhidos={busca.lugares.map((id) => lugares[id]!)}
        mudar={(ids) => mudar({ lugares: ids })}
        seguir={() => ir(seguinte)}
      />
    )
  else if (passo === 'meios')
    caixa = (
      <Opcoes
        rotulos={MEIOS}
        ativo={(k) => busca.meios.includes(k)}
        tocar={(k) =>
          mudar({
            meios: busca.meios.includes(k)
              ? busca.meios.length > 1
                ? busca.meios.filter((x) => x !== k)
                : busca.meios
              : [...busca.meios, k].toSorted(),
          })
        }
      />
    )
  else if (passo === 'tempo')
    caixa = (
      <Opcoes
        rotulos={TEMPOS.map((t) => t + ' min')}
        ativo={(k) => busca.tempo === k}
        tocar={(k) => mudar({ tempo: k })}
      />
    )
  else if (passo === 'negocio')
    caixa = (
      <Negocio
        busca={busca}
        editando={editando}
        escolher={(comprar) => {
          const mudou = comprar !== busca.comprar
          mudar(mudou ? { comprar, preco: PRECO_INICIAL[comprar ? 1 : 0] } : { comprar })
          ir(editando && !mudou ? 'resultado' : 'preco')
        }}
      />
    )
  else if (passo === 'preco')
    caixa = (
      <Preco
        valores={PRECOS[busca.comprar ? 1 : 0]}
        indice={busca.preco}
        mudar={(preco) => mudar({ preco })}
      />
    )
  else caixa = <Prioridades busca={busca} mudar={mudar} />

  const ultimo = passo === 'prioridades'
  const caixaRef = useRef<HTMLDivElement>(null)
  return (
    <>
      {passo !== 'lugares' && <p className="passo">Passo {pos + 1} de 6</p>}
      <h1 id="title" tabIndex={-1}>
        {TITULOS[passo]}
      </h1>
      <p className="sub">{subs[passo]}</p>
      <div className="photo">
        <Fundo atual={foto} />
        <div className="box" ref={caixaRef}>
          {caixa}
          {passo !== 'lugares' && (
            <div className="actions row">
              <button
                type="button"
                disabled={ultimo && editando && !busca.prioridades.length}
                onClick={() => ir(editando ? 'resultado' : antes(passo))}
              >
                {editando ? 'Ver resultados' : 'Voltar'}
              </button>
              {passo !== 'negocio' && (
                <button
                  type="button"
                  className="blue seguir"
                  disabled={ultimo && !busca.prioridades.length}
                  onClick={() => ir(ultimo ? 'resultado' : seguinte)}
                >
                  {ultimo || editando ? 'Ver bairros' : 'Continuar'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <Controles atual={foto} mudar={mudarFoto} />
      {passo === 'lugares' && (
        <CaixaFlutuante alvo={caixaRef}>
          <Lugares
            prefixo="f-"
            todos={lugares}
            escolhidos={busca.lugares.map((id) => lugares[id]!)}
            mudar={(ids) => mudar({ lugares: ids })}
            seguir={() => ir(seguinte)}
          />
        </CaixaFlutuante>
      )}
    </>
  )
}
