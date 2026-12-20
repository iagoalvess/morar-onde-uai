// Baixa as fontes para dados/brutos/ (fora do git). Uso: npm run baixar
//
// - PBH, portal de dados abertos (CKAN): CSVs separados por ";", geometria em WKT (UTM 23S).
//   O ckan.pbh.gov.br às vezes devolve 503; os mesmos caminhos funcionam em dados.pbh.gov.br.
// - PBH, geoserver (WFS): camadas em GeoJSON, já em UTM 23S (EPSG:31983).
// - Sejusp-MG: bases completas do REDS na pasta pública do Google Drive linkada em
//   https://www.seguranca.mg.gov.br/index.php/transparencia/dados-abertos (atualizada todo mês).
// Cada fonte está descrita em dados/DADOS.md.
import { createWriteStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'
import { fileURLToPath } from 'node:url'

const BRUTOS = join(dirname(fileURLToPath(import.meta.url)), '..', 'brutos')
const CKAN = 'https://dados.pbh.gov.br'
const WFS = 'https://geoservicos.pbh.gov.br/geoserver/wfs'
const PASTA_SEJUSP = '1CjziaHx_ehpY6XozeV5FIR-zoCfCjh8k'
// os portais recusam clientes sem cara de navegador
const CAB = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
}

/** Conjuntos do CKAN da PBH (o CSV mais recente de cada um) → nome em dados/brutos/. */
const CONJUNTOS: Record<string, string> = {
  'bairro-popular': 'bairros.csv',
  'regiao-administrativa': 'regionais.csv',
  'pop-domic-bairro-2022': 'populacao.csv',
  'alvara-local-funcionamento': 'alvaras.csv',
  'rede-de-assistencia-saude': 'saude.csv',
  'area-de-abrangencia-saude': 'abrangencia-saude.csv',
  'parques-municipais': 'parques.csv',
  'zona-de-ruido-aeronautica': 'ruido-aviao.csv',
}

/** Camadas do geoserver da PBH → nome em dados/brutos/. */
const CAMADAS: Record<string, string> = {
  'ide_bhgeo:ESCOLAS_PARTICULARES': 'escolas-particulares.json',
  'ide_bhgeo:ESCOLAS_ESTADUAIS': 'escolas-estaduais.json',
  'ide_bhgeo:ESCOLAS_FEDERAIS': 'escolas-federais.json',
  'ide_bhgeo:ESCOLAS_MUNICIPAIS_ENSINO_FUNDAMENTAL': 'escolas-municipais.json',
  'ide_bhgeo:ESCOLAS_MUNICIPAIS_EDUCACAO_INFANTIL': 'escolas-infantis.json',
  'ide_bhgeo:CRECHES_CONVENIADAS': 'creches.json',
  'ide_bhgeo:HOSPITAIS': 'hospitais.json',
  'ide_bhgeo:ESTACAO_METRO': 'metro.json',
  'ide_bhgeo:ESTACAO_ONIBUS': 'estacoes-onibus.json',
  'ide_bhgeo:PONTO_ONIBUS': 'pontos-onibus.json',
  'ide_bhgeo:FEIRA': 'feiras.json',
  'ide_bhgeo:FERROVIA': 'ferrovia.json',
  'ide_bhgeo:ROTA_CICLOVIARIA': 'ciclovias.json',
  'simdec:SIMDEC_MANCHA_INUNDACAO_SUPDEC_NOVA': 'alagamento.json',
  'ide_bhgeo:ENSINO_SUPERIOR': 'ensino-superior.json',
  'smfa:SHOPPING_BH_VIZINHO': 'shoppings.json',
  'smfa:AEROPORTO': 'aeroportos.json',
  'ide_bhgeo:ATRATIVO_TURISTICO': 'atrativos.json',
}

async function texto(url: string) {
  const r = await fetch(url, { headers: CAB })
  if (!r.ok) throw new Error(`${r.status} em ${url}`)
  return r.text()
}

async function baixar(url: string, destino: string) {
  const r = await fetch(url, { headers: CAB })
  if (!r.ok || !r.body) throw new Error(`${r.status} em ${url}`)
  const total = Number(r.headers.get('content-length') ?? 0)
  if (total && existsSync(destino) && statSync(destino).size === total) {
    console.log(`já atualizado: ${destino}`)
    await r.body.cancel()
    return
  }
  await pipeline(Readable.fromWeb(r.body as ReadableStream), createWriteStream(destino))
  console.log(`${(statSync(destino).size / 1e6).toFixed(1)} MB → ${destino}`)
}

type Recurso = { url: string; format?: string; created?: string }

async function recursos(conjunto: string): Promise<Recurso[]> {
  const j = JSON.parse(await texto(`${CKAN}/api/3/action/package_show?id=${conjunto}`)) as {
    result: { resources: Recurso[] }
  }
  return j.result.resources
    .filter((r) => /csv/i.test(r.format ?? '') || r.url.endsWith('.csv'))
    .map((r) => ({ ...r, url: r.url.replace('ckan.pbh.gov.br', 'dados.pbh.gov.br') }))
}

/** CSV mais recente de um conjunto do portal da PBH. */
async function ckanMaisRecente(conjunto: string): Promise<string> {
  const ult = (await recursos(conjunto))
    .toSorted((a, b) => (a.created ?? '').localeCompare(b.created ?? ''))
    .at(-1)
  if (!ult) throw new Error(`sem CSV em ${conjunto}`)
  return ult.url
}

/** Arquivos da pasta pública do Drive: [id, nome]. */
async function listarPasta(id: string): Promise<[string, string][]> {
  const html = await texto(`https://drive.google.com/embeddedfolderview?id=${id}`)
  const re =
    /<a href="https:\/\/drive\.google\.com\/file\/d\/([\w-]+)[^"]*"[^>]*>[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g
  return [...html.matchAll(re)].map((m) => [m[1]!, m[2]!])
}

const doDrive = (id: string) =>
  `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`

mkdirSync(BRUTOS, { recursive: true })

// ---------- PBH, CKAN ----------
for (const [conjunto, nome] of Object.entries(CONJUNTOS))
  await baixar(await ckanMaisRecente(conjunto), join(BRUTOS, nome))

// ITBI: um CSV por mês; os 12 últimos
const itbi = (await recursos('itbi-relatorios'))
  .map((r) => ({ url: r.url, mes: r.url.match(/(20\d{4})\.csv$/)?.[1] ?? '' }))
  .filter((r) => r.mes)
  .toSorted((a, b) => a.mes.localeCompare(b.mes))
  .slice(-12)
if (itbi.length < 12) throw new Error(`ITBI: esperava 12 meses, achei ${itbi.length}`)
// o gerador lê os 12 meses mais recentes que encontrar; meses antigos não atrapalham
for (const r of itbi) await baixar(r.url, join(BRUTOS, `itbi-${r.mes}.csv`))

// ---------- PBH, geoserver ----------
for (const [camada, nome] of Object.entries(CAMADAS)) {
  const url = `${WFS}?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:31983&typeNames=${camada}`
  await baixar(url, join(BRUTOS, nome))
}

// ---------- Sejusp-MG ----------
const arquivos = await listarPasta(PASTA_SEJUSP)
const roubo = arquivos.find(([, n]) => /^Alvo - Roubo Consumado/i.test(n))
if (!roubo) throw new Error('Não achei "Alvo - Roubo Consumado" na pasta da Sejusp.')
console.log('roubos:', roubo[1])
await baixar(doDrive(roubo[0]), join(BRUTOS, 'roubos.csv'))

// Furtos vêm em arquivos por faixa de anos ("Furto Consumado - Jan 2022 a Out 2026.csv").
// Só precisamos dos últimos 24 meses: os arquivos que terminam no ano retrasado ou depois.
const desde = new Date().getFullYear() - 2
const furtos = arquivos.filter(([, n]) => {
  if (!/^Furto Consumado - /i.test(n)) return false
  const anos = (n.match(/\d{4}/g) ?? []).map(Number)
  return !anos.length || Math.max(...anos) >= desde || anos.length === 1
})
if (!furtos.length) throw new Error('Não achei "Furto Consumado" na pasta da Sejusp.')
for (const [id, nome] of furtos) {
  const ano = nome.match(/\d{4}/)?.[0] ?? id
  console.log('furtos:', nome)
  await baixar(doDrive(id), join(BRUTOS, `furtos-${ano}.csv`))
}
