// Leitura das gravações do feed: arquivos .csv.gz (ou .csv) numa pasta, em qualquer profundidade.
// Dois formatos:
//  - o do Worker (transito/): o CSV do feed como veio, com cabeçalho "EV;HR;LT;LG;NV;VL;NL;DG;SV;DT";
//  - o do gravador antigo de teste (privado/dados-teste/gravar-feed.mjs): sem cabeçalho e sem EV,
//    "HR;LT;LG;NV;VL;NL;DG;SV;DT", vários membros gzip num arquivo.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

export interface Leitura {
  /** HR em segundos, contando a hora de Brasília como se fosse UTC (só serve para diferenças e para ler a hora local) */
  t: number
  /** NV, número de ordem do veículo */
  veiculo: number
  /** NL, código interno da linha */
  linha: number
  /** SV: 1 ida, 2 volta; 0, 3 ou vazio (NaN) = fora de viagem */
  sentido: number
  lat: number
  lon: number
  /** VL, km/h instantânea */
  velocidade: number
  /** DT, metros desde o início da viagem */
  distancia: number
}

const COLUNAS = ['HR', 'LT', 'LG', 'NV', 'VL', 'NL', 'SV', 'DT'] as const
type Coluna = (typeof COLUNAS)[number]
const SEM_CABECALHO = ['HR', 'LT', 'LG', 'NV', 'VL', 'NL', 'DG', 'SV', 'DT']

const numero = (texto: string | undefined): number => {
  const limpo = (texto ?? '').trim()
  return limpo === '' ? Number.NaN : Number(limpo.replace(',', '.'))
}

/** "AAAAMMDDhhmmss" → segundos (hora local tratada como UTC). */
export function lerHorario(texto: string | undefined): number {
  const s = (texto ?? '').trim()
  if (!/^\d{14}$/.test(s)) return Number.NaN
  const n = (i: number, k: number) => Number(s.slice(i, i + k))
  return Date.UTC(n(0, 4), n(4, 2) - 1, n(6, 2), n(8, 2), n(10, 2), n(12, 2)) / 1000
}

/** Lê o texto de uma gravação. Linhas incompletas ou sem número ficam de fora. */
export function lerCsv(texto: string): Leitura[] {
  const linhas = texto.split(/\r?\n/)
  let colunas = SEM_CABECALHO
  const primeira = (linhas[0] ?? '').split(';').map((c) => c.trim().toUpperCase())
  let inicio = 0
  if (primeira[0] === 'EV') {
    colunas = primeira
    inicio = 1
  }
  const indice = {} as Record<Coluna, number>
  for (const c of COLUNAS) {
    const i = colunas.indexOf(c)
    if (i < 0) throw new Error(`Coluna ${c} ausente no cabeçalho "${linhas[0]}"`)
    indice[c] = i
  }

  const saida: Leitura[] = []
  for (let k = inicio; k < linhas.length; k++) {
    const campos = (linhas[k] ?? '').split(';')
    if (campos.length < colunas.length) continue
    if (campos[0]?.trim() === 'EV') continue // cabeçalho repetido (arquivos emendados)
    const leitura: Leitura = {
      t: lerHorario(campos[indice.HR]),
      veiculo: numero(campos[indice.NV]),
      linha: numero(campos[indice.NL]),
      sentido: numero(campos[indice.SV]),
      lat: numero(campos[indice.LT]),
      lon: numero(campos[indice.LG]),
      velocidade: numero(campos[indice.VL]),
      distancia: numero(campos[indice.DT]),
    }
    if (
      Number.isFinite(leitura.t) &&
      Number.isFinite(leitura.veiculo) &&
      Number.isFinite(leitura.lat) &&
      Number.isFinite(leitura.lon) &&
      Number.isFinite(leitura.distancia)
    ) {
      saida.push(leitura)
    }
  }
  return saida
}

/** Conteúdo de um arquivo de gravação (gzip de um ou vários membros, ou texto). */
export function textoDoArquivo(bytes: Uint8Array, nome: string): string {
  const gz = nome.endsWith('.gz') || (bytes[0] === 0x1f && bytes[1] === 0x8b)
  return (gz ? gunzipSync(bytes) : Buffer.from(bytes)).toString('latin1')
}

/** Todos os .csv.gz/.csv de uma pasta (recursivo), em ordem de nome = ordem de tempo. */
export async function listarGravacoes(pasta: string): Promise<string[]> {
  let itens
  try {
    itens = await readdir(pasta, { recursive: true, withFileTypes: true })
  } catch {
    return []
  }
  return itens
    .filter((i) => i.isFile() && /\.csv(\.gz)?$/.test(i.name))
    .map((i) => join(i.parentPath, i.name))
    .toSorted((a, b) => a.replaceAll('\\', '/').localeCompare(b.replaceAll('\\', '/')))
}

export async function lerArquivo(caminho: string): Promise<Leitura[]> {
  return lerCsv(textoDoArquivo(await readFile(caminho), caminho))
}
