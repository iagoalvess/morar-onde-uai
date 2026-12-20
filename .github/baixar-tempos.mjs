// Baixa da versão publicada os .bin de tempos listados em site/public/dados/tempos/indice.json
// (os .bin ficam fora do git). Uso: node .github/baixar-tempos.mjs [endereço do site]
// Confere o tamanho de cada arquivo (origens × destinos × 2 bytes): se o indice.json local
// não bate com o publicado (lugares ou bairros mudaram), para com erro; aí rode npm run tempos.
import { readFile, writeFile } from 'node:fs/promises'

const site = (process.argv[2] ?? 'https://morar-onde-uai.pages.dev').replace(/\/$/, '')
const pasta = new URL('../site/public/dados/tempos/', import.meta.url)
const indice = JSON.parse(await readFile(new URL('indice.json', pasta), 'utf8'))
const esperado = indice.origens * indice.destinos * 2
const arquivos = [...new Set(Object.values(indice.modos).flatMap((m) => [m.ida, m.volta]))]

for (const nome of arquivos) {
  const resposta = await fetch(`${site}/dados/tempos/${nome}`)
  if (!resposta.ok) throw new Error(`${nome}: HTTP ${resposta.status} em ${site}`)
  const bytes = new Uint8Array(await resposta.arrayBuffer())
  if (bytes.length !== esperado) {
    throw new Error(
      `${nome}: ${bytes.length} bytes, esperado ${esperado} pelo indice.json local. Rode npm run tempos.`,
    )
  }
  await writeFile(new URL(nome, pasta), bytes)
  process.stdout.write(`${nome}: ok\n`)
}
