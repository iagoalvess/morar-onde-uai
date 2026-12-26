// Roda no build (paginas.mjs), não no navegador. Grava em dist/ o HTML com o texto dentro, para quem não roda
// JavaScript (boa parte dos buscadores e das IAs): a tela inicial, /dados, /bairros, uma página por bairro e o 404.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToString } from 'react-dom/server'
import { App, TITULO_DADOS } from './App.tsx'
import { Cabecalho } from './componentes/Cabecalho.tsx'
import { Forma, Negrito } from './componentes/Forma.tsx'
import { Credito, Imagem } from './componentes/Fotos.tsx'
import { Rodape } from './componentes/Rodape.tsx'
import { BUSCA_INICIAL } from './lib/busca.ts'
import type { Dados } from './lib/dados.ts'
import { fontes } from './lib/fontes.ts'
import { FOTO_DO_TEMA, FOTOS } from './lib/fotos.ts'
import { METROS, MORADORES_MINIMOS, semAcento, total } from './lib/regras.ts'
import { type Bloco, blocos, type Contexto, densidadeTipica, dinheiro } from './lib/textos.ts'
import type { Bairro, Regional } from './lib/tipos.ts'

/** Falta o autor aprovar o modelo: até lá, só a tela inicial e /dados saem prontas. */
const COM_BAIRROS = !!process.env.COM_BAIRROS

const LAGOA = FOTOS.findIndex((f) => f.arquivo === 'lagoa')
const SITE = 'https://morar.lab31.com.br'
const REGIONAIS: Record<Regional, string> = {
  BA: 'Barreiro',
  CS: 'Centro-Sul',
  LE: 'Leste',
  NE: 'Nordeste',
  NO: 'Noroeste',
  NT: 'Norte',
  OE: 'Oeste',
  PA: 'Pampulha',
  VN: 'Venda Nova',
}

export const slug = (nome: string) =>
  semAcento(nome)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Os mesmos bairros que o resultado mostra: ficam de fora campus, lagoa e áreas quase sem moradores. */
export const comPagina = (bs: Bairro[]) =>
  bs.filter((b) => (b.populacao ?? MORADORES_MINIMOS) >= MORADORES_MINIMOS)

const contexto = (d: Dados, comprar: boolean): Contexto => ({
  busca: { ...BUSCA_INICIAL, comprar, preco: 0 },
  cidade: d.bairros.cidade,
  lugares: [],
  fontes: fontes(d.bairros.periodos, d.indice),
  densidadeTipica: densidadeTipica(d.bairros.bairros),
})

/** Os blocos da ficha sem o que depende da busca: aluguel e venda, e não os trajetos. */
export function fichaDe(b: Bairro, d: Dados): Bloco[] {
  const de = (comprar: boolean) =>
    blocos(
      { b, trajetos: [], maisLongo: 0, atendidas: [], cabe: null, total: total(b, comprar) },
      contexto(d, comprar),
    )
  const [, aluguel, ...resto] = de(false)
  return [aluguel!, de(true)[1]!, ...resto]
}

export function descricao(b: Bairro): string {
  const [aluguel, venda] = [total(b, false), b.preco?.confiavel ? b.preco.m2Meio : null]
  const precos = [
    aluguel && `aluguel de ${METROS} m² por volta de ${dinheiro(aluguel)} por mês`,
    venda && `venda a ${dinheiro(venda)} o m²`,
  ].filter(Boolean)
  return `${b.nome}, regional ${REGIONAIS[b.regional]} de Belo Horizonte: ${[...precos, 'segurança, comércio, saúde, parques e transporte'].join(', ')}. Dados públicos, com fonte e data.`
}

const proximos = (b: Bairro, todos: Bairro[]) => {
  const longe = (x: Bairro) => Math.hypot(x.centro[0] - b.centro[0], x.centro[1] - b.centro[1])
  return todos
    .filter((x) => x.id !== b.id)
    .toSorted((x, y) => longe(x) - longe(y))
    .slice(0, 10)
}

const Links = ({ bairros }: { bairros: Bairro[] }) => (
  <div className="row">
    {bairros.map((b) => (
      <a key={b.id} href={'/bairro/' + slug(b.nome)}>
        {b.nome}
      </a>
    ))}
  </div>
)

function Ficha({ b, d, todos }: { b: Bairro; d: Dados; todos: Bairro[] }) {
  return (
    <div id="detalhe">
      <div className="det-cab">
        <Forma b={b} />
        <div className="det-tit">
          <p className="passo">Bairro · Regional {REGIONAIS[b.regional]}</p>
          <h1>{b.nome}</h1>
        </div>
        <div className="det-comp">
          <a className="link" href="/">
            Comparar com a sua rotina
          </a>
        </div>
      </div>
      {fichaDe(b, d).map((bloco, k) => {
        // Aluguel e venda aparecem juntos só aqui: a venda usa outra foto, para não repetir.
        const foto = bloco.titulo === 'Preço de venda' ? LAGOA : (FOTO_DO_TEMA[bloco.titulo] ?? 0)
        return (
          <div key={bloco.titulo} className={'story det-row' + (k % 2 ? ' reverse' : '')}>
            <div className="shot">
              <Imagem i={foto} />
              <Credito i={foto} />
            </div>
            <div>
              <h2>{bloco.titulo}</h2>
              <div className="det-txt">
                {bloco.texto.map((t) => (
                  <p key={t}>
                    <Negrito t={t} />
                  </p>
                ))}
              </div>
              <small className="fonte">{bloco.fonte}</small>
            </div>
          </div>
        )
      })}
      <div className="outros">
        <h2>Bairros próximos</h2>
        <Links bairros={proximos(b, todos)} />
        <p className="todos">
          <a href="/bairros">Todos os bairros</a>
        </p>
      </div>
    </div>
  )
}

function Lista({ todos }: { todos: Bairro[] }) {
  return (
    <>
      <h1>Bairros de Belo Horizonte</h1>
      <p className="sub">Preço, segurança, comércio e transporte de cada um.</p>
      <div className="lista-bairros">
        {Object.entries(REGIONAIS).map(([sigla, nome]) => (
          <div key={sigla} className="outros">
            <h2>{nome}</h2>
            <Links
              bairros={todos
                .filter((b) => b.regional === sigla)
                .toSorted((x, y) => x.nome.localeCompare(y.nome, 'pt'))}
            />
          </div>
        ))}
      </div>
    </>
  )
}

const NaoAchamos = () => (
  <>
    <h1>Página não encontrada</h1>
    <p className="sub">O endereço pode ter mudado.</p>
    <div className="res-vazio">
      <a className="link" href="/bairros">
        Ver todos os bairros
      </a>
    </div>
  </>
)

const casca = (miolo: React.ReactNode) =>
  renderToString(
    <>
      <div className="notice">Suas respostas ficam só com você. Não guardamos nada.</div>
      <div className="frame">
        <div id="topo">@topo@</div>
        <main>{miolo}</main>
      </div>
      <div id="pe">@pe@</div>
    </>,
  )
    // Cada um desenhado à parte, como o navegador vai assumi-los (bairro.tsx)
    .replace('@topo@', () => renderToString(<Cabecalho />))
    .replace('@pe@', () => renderToString(<Rodape />))

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** Troca título, descrição e endereço no <head>. Sem `url`, a página pede para não ser indexada. */
export function cabeca(html: string, titulo: string, desc: string, url: string | null): string {
  const troca = (re: RegExp, v: string) => {
    if (!re.test(html)) throw new Error('index.html mudou: não achei ' + re)
    html = html.replace(re, () => v)
  }
  troca(/<title>[^<]*<\/title>/, `<title>${esc(titulo)}</title>`)
  troca(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${esc(desc)}" />`,
  )
  troca(/(<meta property="og:title" content=")[^"]*/, `<meta property="og:title" content="${esc(titulo)}`)
  troca(
    /(<meta property="og:description" content=")[^"]*/,
    `<meta property="og:description" content="${esc(desc)}`,
  )
  troca(/(<meta property="og:url" content=")[^"]*/, `<meta property="og:url" content="${url ?? SITE + '/'}`)
  troca(
    /<link rel="canonical"[^>]*>/,
    url ? `<link rel="canonical" href="${url}" />` : '<meta name="robots" content="noindex" />',
  )
  return html
}

const PRONTO = '<!--pronto-->'
const encaixar = (html: string, miolo: string) => {
  if (!html.includes(PRONTO)) throw new Error('Falta ' + PRONTO + ' no HTML do build')
  return html.replace(PRONTO, () => miolo)
}

export function gerar(raiz: string) {
  const dist = (p: string) => join(raiz, 'dist', p)
  const ler = <T,>(p: string) => JSON.parse(readFileSync(dist('dados/' + p), 'utf8')) as T
  const d: Dados = {
    bairros: ler('bairros.json'),
    lugares: ler('lugares.json'),
    indice: ler('tempos/indice.json'),
    exemplo: false,
  }

  const mapa = (urls: string[]) => {
    writeFileSync(
      dist('sitemap.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${SITE}${u}</loc></url>`)
        .join('\n')}\n</urlset>\n`,
    )
    // oxlint-disable-next-line no-console -- resumo do build
    console.log(`${urls.length} endereços no mapa do site`)
  }

  const index = readFileSync(dist('index.html'), 'utf8').replace(
    '<div id="root">',
    '<div id="root" data-pronto>',
  )
  writeFileSync(dist('index.html'), encaixar(index, renderToString(<App />)))
  writeFileSync(
    dist('dados.html'),
    cabeca(
      encaixar(index, renderToString(<App naPagina inicial={d} />)),
      TITULO_DADOS,
      'As bases públicas que o Morar em BH usa: preço, aluguel, segurança, comércio, transporte e o que cada uma consegue mostrar.',
      SITE + '/dados',
    ),
  )

  const molde = readFileSync(dist('bairro.html'), 'utf8')
  rmSync(dist('bairro.html'))
  if (!COM_BAIRROS) return mapa(['/', '/dados'])
  rmSync(dist('bairro'), { recursive: true, force: true })
  mkdirSync(dist('bairro'))
  const grava = (arquivo: string, titulo: string, desc: string, url: string | null, miolo: React.ReactNode) =>
    writeFileSync(dist(arquivo), cabeca(encaixar(molde, casca(miolo)), titulo, desc, url))
  const todos = comPagina(d.bairros.bairros)
  for (const b of todos)
    grava(
      `bairro/${slug(b.nome)}.html`,
      `${b.nome}, BH: aluguel, preço e segurança · Morar em BH`,
      descricao(b),
      `${SITE}/bairro/${slug(b.nome)}`,
      <Ficha b={b} d={d} todos={todos} />,
    )
  grava(
    'bairros.html',
    'Bairros de Belo Horizonte · Morar em BH',
    'Todos os bairros de Belo Horizonte, por regional, com preço de aluguel e venda, segurança, comércio e transporte de cada um.',
    SITE + '/bairros',
    <Lista todos={todos} />,
  )
  grava(
    '404.html',
    'Página não encontrada · Morar em BH',
    'O endereço pode ter mudado.',
    null,
    <NaoAchamos />,
  )

  mapa(['/', '/dados', '/bairros', ...todos.map((b) => '/bairro/' + slug(b.nome))])
}
