// Gera dados/transito/fatores.json a partir das gravações do feed.
//   node dados/src/transito/gerar.ts [pasta ...] [--todos-os-dias] [--minimo=N] [--saida=arquivo]
// Sem pasta: dados/brutos/transito (cópia do R2) e transito/brutos (gravador local).
// Com R2_CONTA, R2_CHAVE e R2_SEGREDO no ambiente, antes copia do R2 para dados/brutos/transito
// o que falta (R2_PREFIXO limita, ex.: "2027/").
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { Analise } from './analise.ts'
import { lerArquivo, listarGravacoes } from './ler.ts'
import { jsonPrettier } from './json.ts'
import { configDoAmbiente, sincronizar } from './r2.ts'
import { validarCelulas } from './validar-carro.ts'

const raiz = resolve(import.meta.dirname, '..', '..', '..')
const copiaR2 = join(raiz, 'dados', 'brutos', 'transito')

const argumentos = process.argv.slice(2)
const opcao = (nome: string) => argumentos.find((a) => a.startsWith(`--${nome}`))?.split('=')[1]
const pastas = argumentos.filter((a) => !a.startsWith('--')).map((p) => resolve(p))
if (pastas.length === 0) pastas.push(copiaR2, join(raiz, 'transito', 'brutos'))
const saida = resolve(opcao('saida') ?? join(raiz, 'dados', 'transito', 'fatores.json'))

const r2 = configDoAmbiente()
if (r2) {
  console.log(`Copiando do R2 (${r2.bucket}) para ${relative(raiz, copiaR2)}…`)
  const { noBucket, baixados } = await sincronizar(r2, copiaR2, process.env.R2_PREFIXO ?? '')
  console.log(`  ${noBucket} gravações no bucket, ${baixados} baixadas agora`)
}

const parametros = {
  apenasDiasUteis: !argumentos.includes('--todos-os-dias'),
  ...(opcao('minimo') ? { minimoAmostras: Number(opcao('minimo')) } : {}),
}
const analise = new Analise(parametros)
// validação: a mesma análise com metade dos ônibus (NV par e ímpar)
const metades = [new Analise(parametros), new Analise(parametros)] as const
let arquivos = 0
const inicio = Date.now()
for (const pasta of pastas) {
  analise.novaFonte()
  for (const m of metades) m.novaFonte()
  for (const arquivo of await listarGravacoes(pasta)) {
    const leituras = await lerArquivo(arquivo)
    analise.adicionar(leituras)
    metades.forEach((m, i) => m.adicionar(leituras.filter((l) => l.veiculo % 2 === i)))
    if (++arquivos % 500 === 0) console.log(`  ${arquivos} arquivos, ${analise.contagem.trechos} trechos`)
  }
}
if (arquivos === 0) {
  console.error(`Nenhuma gravação em ${pastas.map((p) => relative(raiz, p)).join(', ')}`)
  process.exit(1)
}

const fatores = analise.resultado()
await mkdir(dirname(saida), { recursive: true })
await writeFile(saida, jsonPrettier(fatores))

const c = analise.contagem
const lista = Object.values(fatores.celulas)
const resumo = (k: 'manha' | 'tarde') => {
  const xs = lista
    .map((x) => x[k])
    .filter((x): x is number => x !== null)
    .toSorted((a, b) => a - b)
  const q = (p: number) => xs[Math.min(xs.length - 1, Math.floor(p * xs.length))]
  return xs.length
    ? `${xs.length} células, mediana ${q(0.5)}, p90 ${q(0.9)}, máx ${xs.at(-1)}`
    : 'nenhuma célula'
}
console.log(
  `${arquivos} arquivos, ${c.leituras} leituras (${c.repetidas} repetidas) em ${((Date.now() - inicio) / 1000).toFixed(0)} s`,
)
console.log(`${c.trechos} trechos usados; descartados: ${JSON.stringify(c.descartados)}`)
console.log(`dias: ${fatores.dias.join(', ') || '—'}`)
console.log(`manhã: ${resumo('manha')}`)
console.log(`tarde: ${resumo('tarde')}`)
console.log(`acima do teto (${fatores.fatorMaximo}): ${fatores.acimaDoTeto}`)
const v = validarCelulas(metades[0].resultado(), metades[1].resultado())
for (const k of ['manha', 'tarde'] as const)
  console.log(
    `validação (${k}): ${v[k].celulas} células nas duas metades; correlação do ajuste ${v[k].correlacao}; ` +
      `mesma direção (mais lenta/rápida que a típica) em ${(v[k].mesmaDirecao * 100).toFixed(0)}%; ` +
      `diferença mediana ${v[k].diferencaMediana}`,
  )
console.log(`→ ${relative(raiz, saida)}`)
