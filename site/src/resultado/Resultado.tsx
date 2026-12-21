import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Forma, Negrito } from '../componentes/Forma.tsx'
import {
  type Busca,
  limite,
  limitesAuxiliares,
  MEIOS,
  modosDosMeios,
  PRIORIDADES,
  TEMPOS,
} from '../lib/busca.ts'
import { carregarMatrizes, type Dados } from '../lib/dados.ts'
import type { Fontes } from '../lib/fontes.ts'
import { FOTOS } from '../lib/fotos.ts'
import { ORDENS, ordenar, poucaOferta, reordenar } from '../lib/regras.ts'
import { melhoresTrajetos, noProprioBairro, type Trajeto } from '../lib/tempos.ts'
import { densidadeTipica, dinheiro, resumo, type Contexto } from '../lib/textos.ts'
import type { Passo } from '../passos/Passos.tsx'
import { Ficha } from './Ficha.tsx'
import { Mapa } from './Mapa.tsx'

type Props = { dados: Dados; fontes: Fontes; busca: Busca; foto: number; editar: (p: Passo) => void }

function Copiar() {
  const [ok, setOk] = useState(false)
  const [manual, setManual] = useState(false)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(location.href)
      setOk(true)
      setTimeout(() => setOk(false), 2200)
    } catch {
      setManual(true)
    }
  }
  return (
    <>
      <button
        type="button"
        className="res-share"
        onClick={copiar}
        aria-label={ok ? 'Link copiado' : 'Copiar link desta busca'}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth={ok ? 2 : 1.8}
          aria-hidden="true"
        >
          <path
            d={
              ok
                ? 'M5 12l5 5 9-10'
                : 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1'
            }
          />
        </svg>
        {ok ? 'Link copiado' : 'Copiar link'}
      </button>
      <div className="copiar" role="status">
        {manual && (
          <label>
            Copie este link
            <input
              readOnly
              value={location.href}
              onFocus={(e) => e.target.select()}
              ref={(el) => el?.select()}
            />
          </label>
        )}
      </div>
    </>
  )
}

const POR_PAGINA = 5

function irPara(id: number) {
  const el = document.getElementById('r' + id)
  el?.focus()
  el?.scrollIntoView({ block: 'center' })
}

export function Resultado({ dados, fontes, busca, foto, editar }: Props) {
  const { bairros, lugares, indice } = dados
  const precisa = busca.lugares.length > 0
  const [trajetos, setTrajetos] = useState<Trajeto[][] | null>(null)
  const [erro, setErro] = useState(false)
  const [pagina, setPagina] = useState(0)
  const [ordem, setOrdem] = useState(0)
  const [atual, setAtual] = useState(-1)
  const [ficha, setFicha] = useState<number[] | null>(null)
  const rolar = useRef(false)

  useEffect(() => {
    if (!precisa) return
    let vivo = true
    carregarMatrizes(dados, modosDosMeios(busca.meios))
      .then(
        (m) =>
          vivo &&
          setTrajetos(
            noProprioBairro(
              melhoresTrajetos(
                m,
                indice.origens,
                indice.destinos,
                busca.lugares,
                indice.semRota,
                limitesAuxiliares(busca.meios),
              ),
              busca.lugares.map((id) => lugares[id]!),
            ),
          ),
      )
      .catch(() => vivo && setErro(true))
    return () => {
      vivo = false
    }
  }, [dados, indice, lugares, busca, precisa])

  const pronto = !precisa || trajetos !== null
  const rows = useMemo(
    () => (pronto ? reordenar(ordenar(bairros, trajetos, busca), ordem) : []),
    [pronto, bairros, trajetos, busca, ordem],
  )
  // Páginas de 5 que se substituem, para a lista não crescer e empurrar a ficha para baixo.
  const paginas = Math.ceil(rows.length / POR_PAGINA)
  const inicio = pagina * POR_PAGINA
  const mostrados = rows.slice(inicio, inicio + POR_PAGINA)
  const escolhidos = busca.lugares.map((id) => lugares[id]!)
  const tipica = useMemo(() => densidadeTipica(bairros.bairros), [bairros])
  const ctx: Contexto = {
    busca,
    cidade: bairros.cidade,
    lugares: escolhidos.map((l) => l.nome),
    fontes,
    densidadeTipica: tipica,
  }
  const idAtual = mostrados.some((r) => r.b.id === atual) ? atual : (mostrados[0]?.b.id ?? -1)
  const idsFicha = ficha ?? (rows[0] ? [rows[0].b.id] : [])
  const naFicha = idsFicha.map((id) => rows.find((r) => r.b.id === id)).filter((r) => !!r)

  useEffect(() => {
    if (!rolar.current) return
    rolar.current = false
    document.getElementById('detalhe')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    document.getElementById('ficha-titulo')?.focus({ preventScroll: true })
  })

  const abrir = (ids: number[]) => {
    rolar.current = true
    setFicha(ids)
  }

  const valor = limite(busca)
  const chips: [string, Passo][] = [
    [busca.comprar ? 'Comprar' : 'Alugar', 'negocio'],
    [escolhidos.length ? escolhidos.map((l) => l.nome).join(' e ') : 'Sem lugares', 'lugares'],
    [busca.meios.map((k) => MEIOS[k]).join(', '), 'meios'],
    [escolhidos.length ? `Até ${TEMPOS[busca.tempo]} min` : '', 'tempo'],
    [busca.prioridades.map((i) => PRIORIDADES[i]).join(', '), 'prioridades'],
    [valor ? `Até ${dinheiro(valor)}${busca.comprar ? '' : ' por mês'}` : 'Sem limite de preço', 'preco'],
  ]
  const titulo = erro
    ? 'Não conseguimos calcular os trajetos'
    : !pronto
      ? 'Procurando bairros…'
      : !rows.length
        ? 'Nenhum bairro com esses limites'
        : `${rows.length} ${rows.length === 1 ? 'bairro para conhecer' : 'bairros para conhecer'}`

  return (
    <>
      <section
        className="res-hero"
        style={{ '--foto': `url(/fotos/${FOTOS[foto]!.arquivo}.jpg)` } as React.CSSProperties}
      >
        <div className="res-in">
          <p className="passo">Seu resultado</p>
          <h1 id="title" tabIndex={-1} aria-live="polite">
            {titulo}
          </h1>
          <div className="res-chips">
            {chips.map(([t, p]) =>
              t ? (
                <button key={p} type="button" onClick={() => editar(p)}>
                  {t}
                </button>
              ) : null,
            )}
            {/* Recarrega a página sem a busca no endereço: volta ao primeiro passo, vazio. */}
            <a href="/">Nova busca</a>
          </div>
          <Copiar />
        </div>
      </section>

      {erro && (
        <div className="res-vazio">
          <p>Os tempos de viagem não carregaram. Verifique a conexão e tente de novo em instantes.</p>
          <div className="row">
            <button type="button" onClick={() => location.reload()}>
              Tentar de novo
            </button>
          </div>
        </div>
      )}

      {pronto && !rows.length && (
        <div className="res-vazio">
          <p>Aumente o tempo de viagem ou reveja o preço.</p>
          <div className="row">
            <button type="button" onClick={() => editar('tempo')}>
              Mudar o tempo
            </button>
            <button type="button" onClick={() => editar('preco')}>
              Rever preço
            </button>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <div className="result">
            <aside>
              <Mapa
                bairros={bairros.bairros}
                mostrados={mostrados}
                lugares={escolhidos}
                atual={idAtual}
                inicio={inicio}
                irPara={irPara}
              />
            </aside>
            <div>
              <div className="ordem" role="group" aria-label="Ordenar bairros">
                <span>Ordenar por</span>
                {ORDENS.map((o, i) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={ordem === i}
                    onClick={() => {
                      setOrdem(i)
                      setPagina(0)
                    }}
                  >
                    {o}
                  </button>
                ))}
              </div>
              {mostrados.map((r, n) => (
                // Cartão inteiro clicável, como no protótipo; Enter e espaço também abrem.
                <Fragment key={r.b.id}>
                  {ordem === 0 &&
                    poucaOferta(r, busca) &&
                    (n === 0 || !poucaOferta(mostrados[n - 1]!, busca)) && (
                      <p className="pouca-oferta">
                        Nos bairros abaixo houve poucas vendas registradas
                        {busca.comprar ? '' : ' e quase não achamos anúncios de aluguel'}: os portais podem
                        ter pouca coisa.
                      </p>
                    )}
                  <div
                    id={'r' + r.b.id}
                    className={'cartao' + (r.b.id === idAtual ? ' on' : '')}
                    tabIndex={0}
                    role="button"
                    aria-label={'Abrir a ficha de ' + r.b.nome}
                    onClick={() => abrir([r.b.id])}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return
                      e.preventDefault()
                      abrir([r.b.id])
                    }}
                    onFocus={() => setAtual(r.b.id)}
                    onMouseEnter={() => setAtual(r.b.id)}
                  >
                    <span className="num">{String(inicio + n + 1).padStart(2, '0')}</span>
                    <div className="meio">
                      <h2>{r.b.nome}</h2>
                      <div className="dados">
                        {resumo(r, ctx).map((t) => (
                          <span key={t}>
                            <Negrito t={t} />
                          </span>
                        ))}
                      </div>
                      {busca.prioridades.length > 0 && (
                        <p className="prioridades">
                          {busca.prioridades.map((i) => {
                            const ok = r.atendidas.includes(i)
                            return (
                              <span key={i} className={ok ? 'sim' : 'nao'}>
                                <span aria-hidden="true">{ok ? '✓' : '✕'}</span>
                                <span className="sr-only">{ok ? 'Atende: ' : 'Não atende: '}</span>
                                {PRIORIDADES[i]}
                              </span>
                            )
                          })}
                        </p>
                      )}
                      {r.b.alagamento?.length ? (
                        <p className="aviso-chuva">Parte do bairro pode alagar em chuva forte</p>
                      ) : null}
                    </div>
                    <Forma b={r.b} />
                    <span className="chev" aria-hidden="true">
                      ›
                    </span>
                  </div>
                </Fragment>
              ))}
              {paginas > 1 && (
                <nav className="paginas" aria-label="Páginas de bairros">
                  <button type="button" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>
                    ‹ Anteriores
                  </button>
                  <span aria-live="polite">
                    {inicio + 1}–{inicio + mostrados.length} de {rows.length}
                  </span>
                  <button
                    type="button"
                    disabled={pagina === paginas - 1}
                    onClick={() => setPagina(pagina + 1)}
                  >
                    Próximos ›
                  </button>
                </nav>
              )}
            </div>
          </div>
          <section id="detalhe" aria-live="polite">
            {naFicha.length > 0 && <Ficha linhas={naFicha} outros={mostrados} ctx={ctx} abrir={abrir} />}
          </section>
        </>
      )}
    </>
  )
}
