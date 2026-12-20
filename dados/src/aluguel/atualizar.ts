// Recalibração mensal do aluguel (manual, fora do CI): baixa as medianas de aluguel por bairro publicadas pela
// Corrida dos Bairros e grava src/aluguel/referencias-AAAA-MM.json, mantendo o bloco do FipeZAP do arquivo anterior.
//
//   cd dados && node src/aluguel/atualizar.ts && npm run gerar
//
// Duas páginas públicas, uma de cada vez com 3 s de intervalo (o robots.txt delas permite). Guarda só o agregado
// por bairro (mediana, p25, p75 e nº de anúncios), que é o que a própria página publica.
// O FipeZAP sai em PDF (link no arquivo): atualize à mão o bloco "fipezap" quando sair o informe do mês.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Faixa, Referencias } from './modelo.ts'

const DIR = dirname(fileURLToPath(import.meta.url))
const BASE = 'https://acorridadosbairros.com.br/mg/belo-horizonte/'
const num = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'))

/** Tabela "aluguel" da página: uma linha por bairro. Confere com o JSON do mapa da mesma página. */
export function lerTabelaAluguel(html: string): Record<string, Faixa> {
  const tab = html.slice(html.indexOf('id="tabA"'))
  const corpo = tab.slice(0, tab.indexOf('</table>'))
  const out: Record<string, Faixa> = {}
  for (const tr of corpo.split('<tr>').slice(2)) {
    const nome = tr.match(/<a [^>]*>([^<]+?)\s*</)?.[1]?.trim()
    const m2 = tr.match(/class="num med">R\$ ([\d.,]+)/)?.[1]
    const n = tr.match(/class="bdg \w+">n=(\d+)/)?.[1]
    const fx = tr.match(/faixa típica: de R\$ ([\d.,]+) a R\$ ([\d.,]+)/)
    if (!nome || !m2 || !n)
      throw new Error('Linha da tabela de aluguel mudou de formato: ' + tr.slice(0, 200))
    out[nome] = { m2: num(m2), p25: fx ? num(fx[1]!) : null, p75: fx ? num(fx[2]!) : null, n: Number(n) }
  }
  const i = html.indexOf('"aluguel":{"P":')
  const mapa = JSON.parse(html.slice(i + 15, html.indexOf(']],"C"', i) + 2)) as [
    string,
    number,
    number,
    number,
    number,
  ][]
  for (const [nome, , , m2, n] of mapa)
    if (out[nome]?.m2 !== m2 || out[nome]?.n !== n) throw new Error(`Tabela e mapa divergem em ${nome}`)
  if (Object.keys(out).length < 30) throw new Error('Tabela de aluguel com poucos bairros: a página mudou?')
  return out
}

async function baixar(url: string) {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (morar-onde-uai; atualização mensal)' },
  })
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`)
  return r.text()
}

if (import.meta.main) {
  const robots = await baixar('https://acorridadosbairros.com.br/robots.txt')
  if (/^Disallow:\s*\/(mg\/)?\s*$/m.test(robots))
    throw new Error('robots.txt passou a proibir as páginas: pare aqui.')
  const casas = lerTabelaAluguel(await baixar(BASE))
  await new Promise((r) => setTimeout(r, 3000))
  const htmlAp = await baixar(BASE + 'apartamentos/')
  const aps = lerTabelaAluguel(htmlAp)
  const coleta = htmlAp.match(/Coleta: ([^."]+)\./)?.[1] ?? ''

  const anterior = readdirSync(DIR)
    .filter((n) => /^referencias-\d{4}-\d{2}\.json$/.test(n))
    .toSorted()
    .at(-1)!
  const velho = JSON.parse(readFileSync(join(DIR, anterior), 'utf8')) as Referencias
  const bairros: Referencias['anuncios']['bairros'] = {}
  for (const [n, f] of Object.entries(casas)) bairros[n] = { ...bairros[n], casa: f }
  for (const [n, f] of Object.entries(aps)) bairros[n] = { ...bairros[n], ap: f }
  const hoje = new Date().toISOString().slice(0, 10)
  const novo: Referencias = {
    ...velho,
    data: hoje,
    anuncios: { ...velho.anuncios, coleta, bairros },
  }
  const nome = `referencias-${hoje.slice(0, 7)}.json`
  writeFileSync(join(DIR, nome), JSON.stringify(novo, null, 1) + '\n')
  console.log(
    `${nome}: ${Object.keys(bairros).length} bairros (${Object.keys(aps).length} com apartamentos, ${Object.keys(casas).length} com casas); coleta ${coleta}`,
  )
  console.log(`FipeZAP ainda é o de ${velho.fipezap.referencia}: confira o informe novo e atualize à mão.`)
}
