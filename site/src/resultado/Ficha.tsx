import { Forma, Negrito, tom } from '../componentes/Forma.tsx'
import { Credito, Imagem } from '../componentes/Fotos.tsx'
import { limite } from '../lib/busca.ts'
import { FOTO_DO_TEMA } from '../lib/fotos.ts'
import { portais } from '../lib/portais.ts'
import type { Linha } from '../lib/regras.ts'
import { blocos, resumo, type Contexto } from '../lib/textos.ts'

type Props = {
  linhas: Linha[] // 1 = ficha; 2 = comparação
  outros: Linha[] // bairros mostrados, para "Comparar com"
  ctx: Contexto
  abrir: (ids: number[]) => void
}

function Anuncios({ r, ctx, nome }: { r: Linha; ctx: Contexto; nome: boolean }) {
  return (
    <>
      {nome && <p className="det-nome">{r.b.nome}</p>}
      <div className="row">
        {portais(r.b.nome, ctx.busca.comprar, limite(ctx.busca)).map((p) => (
          <a
            key={p.nome}
            className="link logo"
            target="_blank"
            rel="noreferrer"
            href={p.url}
            aria-label={'Ver anúncios no ' + p.nome}
            title={p.nome}
          >
            <img src={`/logos/${p.logo}.png`} alt="" width="56" height="56" />
          </a>
        ))}
      </div>
    </>
  )
}

/** Ficha do bairro na própria página, em linhas com foto; com dois bairros, vira comparação. */
export function Ficha({ linhas, outros, ctx, abrir }: Props) {
  const r = linhas[0]!
  const um = linhas.length === 1
  const cartoes = linhas.map((x) => blocos(x, ctx))
  return (
    <>
      <div className="det-cab">
        {um && <Forma b={r.b} />}
        <div className="det-tit">
          <p className="passo">{um ? 'Ficha do bairro' : 'Comparação'}</p>
          <h2 id="ficha-titulo" tabIndex={-1}>
            {linhas.map((x) => x.b.nome).join(' · ')}
          </h2>
          {um && (
            <div className="dados">
              {resumo(r, ctx).map((t) => (
                <span key={t}>
                  <Negrito t={t} />
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="det-comp">
          {um ? (
            // com um bairro só no resultado, não há com quem comparar
            outros.some((x) => x.b.id !== r.b.id) && (
              <>
                <p className="passo">Comparar com</p>
                <div className="row">
                  {outros
                    .filter((x) => x.b.id !== r.b.id)
                    .map((x) => (
                      <button key={x.b.id} type="button" onClick={() => abrir([r.b.id, x.b.id])}>
                        <i style={{ background: tom(x.b, true) }} />
                        {x.b.nome}
                      </button>
                    ))}
                </div>
              </>
            )
          ) : (
            <div className="row">
              {linhas.map((x) => (
                <button key={x.b.id} type="button" onClick={() => abrir([x.b.id])}>
                  Ver só {x.b.nome}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="det-links">
        <h3>Ver anúncios{um ? '' : ' em cada bairro'}</h3>
        {linhas.map((x) => (
          <Anuncios key={x.b.id} r={x} ctx={ctx} nome={!um} />
        ))}
      </div>
      {cartoes[0]!.map((bloco, k) => {
        const foto = FOTO_DO_TEMA[bloco.titulo] ?? 0
        const fontes = [...new Set(cartoes.map((c) => c[k]!.fonte).filter(Boolean))]
        return (
          <div key={bloco.titulo} className={'story det-row' + (k % 2 ? ' reverse' : '')}>
            <div className="shot">
              <Imagem i={foto} />
              <Credito i={foto} />
            </div>
            <div>
              <h2>{bloco.titulo}</h2>
              {cartoes.map((c, q) => (
                <div key={linhas[q]!.b.id} className="det-txt">
                  {!um && <b className="nome">{linhas[q]!.b.nome}</b>}
                  {c[k]!.texto.map((t) => (
                    <p key={t}>
                      <Negrito t={t} />
                    </p>
                  ))}
                </div>
              ))}
              {fontes.map((f) => (
                <small key={f} className="fonte">
                  {f}
                </small>
              ))}
            </div>
          </div>
        )
      })}
    </>
  )
}
