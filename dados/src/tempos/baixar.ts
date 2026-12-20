// Downloads com cache em dados/brutos/tempos/. Baixa uma vez; depois só lê do disco.

import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'

export const RAIZ = resolve(import.meta.dirname, '../../..')
export const BRUTOS = join(RAIZ, 'dados/brutos/tempos')
export const SAIDA = join(RAIZ, 'site/public/dados/tempos')
export const DADOS_SITE = join(RAIZ, 'site/public/dados')

// O portal da PBH bloqueia clientes sem cara de navegador.
const UA = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Baixa `url` para `brutos/<nome>` (em fluxo, direto para o disco) se ainda não estiver lá. */
export async function baixar(url: string, nome: string): Promise<string> {
  const destino = join(BRUTOS, nome)
  if (existsSync(destino)) return destino
  mkdirSync(dirname(destino), { recursive: true })
  for (let tentativa = 1; ; tentativa++) {
    console.log(`baixando ${nome} ← ${url.slice(0, 120)}`)
    try {
      const r = await fetch(url, { headers: UA })
      if (r.ok && r.body) {
        await pipeline(Readable.fromWeb(r.body as ReadableStream), createWriteStream(destino + '.parcial'))
        renameSync(destino + '.parcial', destino)
        return destino
      }
      if (tentativa >= 4) throw new Error(`${url} respondeu ${r.status}`)
      console.log(`  respondeu ${r.status}; nova tentativa em ${tentativa * 20} s`)
    } catch (e) {
      if (tentativa >= 4) throw e
      console.log(`  falhou (${(e as Error).message}); nova tentativa em ${tentativa * 20} s`)
    }
    await espera(tentativa * 20_000)
  }
}

export const lerJson = <T>(caminho: string): T => JSON.parse(readFileSync(caminho, 'utf8')) as T

export const URLS = {
  gtfs: 'https://s3.amazonaws.com/mobilibus-uploads/gtfs/GTFSBHTRANS.zip',
  bairros: 'https://dados.pbh.gov.br/api/3/action/package_show?id=bairro-popular',
  // Curvas de nível de 5 m da PBH, tiradas do modelo de terreno do levantamento a laser (dataset "curva-de-nivel-de-5m").
  curvas:
    'https://dados.pbh.gov.br/dataset/a8a50e2e-9af9-4cf4-bebf-5a5b16dc0e10/resource/61cca833-a146-41ea-b8eb-0c63f927c8cd/download/curva_de_nivel_5m.json',
  metro:
    'https://geoservicos.pbh.gov.br/geoserver/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:31983&typeNames=ide_bhgeo:ESTACAO_METRO',
  // A Overpass pública vive lotada (502/406); o recorte do Sudeste da Geofabrik é estável. ~870 MB, baixado uma vez.
  osm: 'https://download.geofabrik.de/south-america/brazil/sudeste-latest.osm.pbf',
}

/** CSV mais recente do dataset "bairro-popular" (o CKAN informa o endereço do arquivo). */
export async function baixarBairrosPbh(): Promise<string> {
  const destino = join(BRUTOS, 'bairro-popular.csv')
  if (existsSync(destino)) return destino
  const pacote = lerJson<{ result: { resources: { format: string; url: string }[] } }>(
    await baixar(URLS.bairros, 'bairro-popular.pacote.json'),
  )
  const csv = pacote.result.resources.filter((r) => /csv/i.test(r.format)).at(-1)
  if (!csv) throw new Error('bairro-popular sem CSV')
  return baixar(csv.url.replace('ckan.pbh.gov.br', 'dados.pbh.gov.br'), 'bairro-popular.csv')
}

/** Recorte de BH com folga, em lat/lon. */
export const CAIXA_BH = { s: -20.07, n: -19.77, o: -44.07, l: -43.85 }
