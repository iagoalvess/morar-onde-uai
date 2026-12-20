// Endereço de cada bairro no ZAP e no Netimóveis, a partir das listas públicas dos próprios portais:
// o guia de bairros do ZAP e o sitemap de bairros do Netimóveis. Grava site/src/lib/portais-bairros.ts
// só com as exceções à regra padrão (o nome sem acento, com "sta-"/"sto-" no ZAP).
// Bairro que o portal não tem fica `null`: o site abre a busca de BH inteira em vez de dar 404.
//
// Uso: node src/portais.ts --zap <guia.html>
//   O ZAP recusa pedidos automáticos (Cloudflare, 403): salve antes a página do guia de bairros
//   (https://www.zapimoveis.com.br/guia-de-bairros/mg+belo-horizonte/) pelo navegador e passe o arquivo. O Netimóveis é baixado direto (2 pedidos).
//   Rodar quando um link de portal reclamar; não faz parte da rotina mensal.

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'

const NAVEGADOR =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
const GUIA_ZAP = 'https://www.zapimoveis.com.br/guia-de-bairros/mg+belo-horizonte/'
const SITEMAPS_NET = [1, 2].map((n) => `https://www.netimoveis.com/sitemaps/sitemap-bairros_${n}.xml`)
const SAIDA = resolve(import.meta.dirname, '../../site/src/lib/portais-bairros.ts')
const BAIRROS = resolve(import.meta.dirname, '../../site/public/dados/bairros.json')

const REGIONAIS: Record<string, string> = {
  BA: 'barreiro',
  CS: 'centro-sul',
  LE: 'leste',
  NE: 'nordeste',
  NO: 'noroeste',
  NT: 'norte',
  OE: 'oeste',
  PA: 'pampulha',
  VN: 'venda-nova',
}

export const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Regra padrão do site (portais.ts): o ZAP abrevia "Santa" e "Santo" no começo. */
export const zapPadrao = (s: string) => s.replace(/^santa-/, 'sta-').replace(/^santo-/, 'sto-')

/** Abreviações do ZAP, aplicadas palavra a palavra e nem sempre (ex.: "cid-nova", mas "jd-america"). */
const ABREVIA: Record<string, string> = {
  sao: 's',
  jardim: 'jd',
  nova: 'nv',
  novo: 'nv',
  dom: 'd',
  conjunto: 'conj',
  vila: 'vl',
  parque: 'pq',
  cidade: 'cid',
  santa: 'sta',
  santo: 'sto',
}

/** Grafias candidatas no ZAP: cada palavra abreviada ou não, "Suíça" como "suissa", e com a regional no fim. */
export function candidatosZap(nome: string, regional: string): string[] {
  const palavras = slug(nome)
    .replace(/(^|-)nossa-senhora(?=-|$)/g, '$1n-sra')
    .replace(/suica/g, 'suissa')
    .split('-')
  let variantes = ['']
  for (const p of palavras) {
    const opcoes = ABREVIA[p] ? [p, ABREVIA[p]] : [p]
    variantes = variantes.flatMap((v) => opcoes.map((o) => (v ? `${v}-${o}` : o)))
  }
  const sufixo = REGIONAIS[regional]
  return [...variantes, ...(sufixo ? variantes.map((v) => `${v}-${sufixo}`) : [])]
}

/** Grafias candidatas no Netimóveis: o nome sem acento e "Suíça" como "suissa". */
export const candidatosNet = (nome: string): string[] => [
  ...new Set([slug(nome), slug(nome).replace(/suica/g, 'suissa')]),
]

async function texto(url: string): Promise<string> {
  const r = await fetch(url, { headers: { 'User-Agent': NAVEGADOR, 'Accept-Language': 'pt-BR' } })
  if (!r.ok) throw new Error(`${url} respondeu ${r.status}`)
  return r.text()
}

async function main() {
  const { values } = parseArgs({ options: { zap: { type: 'string' } } })
  if (!values.zap) throw new Error(`passe --zap <arquivo> com a página ${GUIA_ZAP} salva pelo navegador`)
  const zap = new Set(
    [
      ...readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), values.zap), 'utf8').matchAll(
        /guia-de-bairros\/mg\+belo-horizonte\+([a-z0-9-]+)/g,
      ),
    ].map((m) => m[1]!),
  )
  const net = { locacao: new Set<string>(), venda: new Set<string>() }
  for (const url of SITEMAPS_NET) {
    for (const m of (await texto(url)).matchAll(
      /\/(locacao|venda)\/minas-gerais\/belo-horizonte\/bairros\/([a-z0-9-]+)</g,
    ))
      net[m[1] as 'locacao' | 'venda'].add(m[2]!)
  }
  if (zap.size < 300 || net.locacao.size < 150 || net.venda.size < 200)
    throw new Error(
      `listas curtas demais (ZAP ${zap.size}, Netimóveis ${net.locacao.size}/${net.venda.size}): o formato mudou?`,
    )

  const { bairros } = JSON.parse(readFileSync(BAIRROS, 'utf8')) as {
    bairros: { nome: string; regional: string }[]
  }
  const excecoes = {
    zap: {} as Record<string, string | null>,
    locacao: {} as Record<string, string | null>,
    venda: {} as Record<string, string | null>,
  }
  const contagem = { zap: 0, locacao: 0, venda: 0 }
  for (const { nome, regional } of bairros) {
    const z = candidatosZap(nome, regional).find((c) => zap.has(c)) ?? null
    if (z) contagem.zap++
    if (z !== zapPadrao(slug(nome))) excecoes.zap[nome] = z
    for (const tipo of ['locacao', 'venda'] as const) {
      const n = candidatosNet(nome).find((c) => net[tipo].has(c)) ?? null
      if (n) contagem[tipo]++
      if (n !== slug(nome)) excecoes[tipo][nome] = n
    }
  }

  const data = new Date().toISOString().slice(0, 10)
  const ts = `// Gerado por dados/src/portais.ts em ${data}, das listas públicas dos portais. Não editar à mão.
// Só as exceções à regra padrão de portais.ts; null = o portal não tem o bairro (abre a busca de BH).
// ZAP: ${contagem.zap} de ${bairros.length} bairros. Netimóveis: ${contagem.locacao} no aluguel, ${contagem.venda} na venda.
export const ZAP: Record<string, string | null> = ${JSON.stringify(excecoes.zap, null, 2)}
export const NETIMOVEIS: Record<'locacao' | 'venda', Record<string, string | null>> = ${JSON.stringify({ locacao: excecoes.locacao, venda: excecoes.venda }, null, 2)}
`
  writeFileSync(SAIDA, ts)
  console.log(
    `${SAIDA}\nZAP ${contagem.zap}/${bairros.length}, Netimóveis aluguel ${contagem.locacao}, venda ${contagem.venda}`,
  )
}

if (import.meta.main) await main()
