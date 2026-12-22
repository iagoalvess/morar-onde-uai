// Gera dados/transito/onibus.json: fator de atraso no pico por sublinha de ônibus, validado com metade dos veículos.
//   node dados/src/transito/gerar-onibus.ts [pasta ...]
// Sem pasta: dados/brutos/transito (cópia do R2, feita por gerar.ts) e transito/brutos.
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { jsonPrettier } from './json.ts'
import { lerArquivo, listarGravacoes } from './ler.ts'
import { MedidaReal, PARAMETROS, PICOS, calcular, validar } from './onibus.ts'
import { lerBdlinha, lerTabela } from './tabela-onibus.ts'

const raiz = resolve(import.meta.dirname, '..', '..', '..')
const pastas = process.argv.slice(2).map((p) => resolve(p))
if (pastas.length === 0)
  pastas.push(join(raiz, 'dados', 'brutos', 'transito'), join(raiz, 'transito', 'brutos'))
const saida = join(raiz, 'dados', 'transito', 'onibus.json')

const inicio = Date.now()
const bd = await lerBdlinha()
const { tabela, comprimento, dia } = await lerTabela()
console.log(
  `tabela da BHTrans (dia útil de referência ${dia}): ${comprimento.size} sublinhas, em ${((Date.now() - inicio) / 1000).toFixed(0)} s`,
)

const sublinha = (nl: number) => bd.get(nl)
const medida = new MedidaReal((nl) => {
  const s = bd.get(nl)
  return s ? comprimento.get(s) : undefined
})
let arquivos = 0
const dias = new Set<string>()
for (const pasta of pastas) {
  medida.novaFonte()
  for (const arquivo of await listarGravacoes(pasta)) {
    medida.adicionar(await lerArquivo(arquivo))
    arquivos++
    const m = arquivo.replaceAll('\\', '/').match(/(\d{4})\/(\d\d)\/(\d\d)\/\d\d\/\d\d\.csv/)
    if (m) dias.add(`${m[1]}-${m[2]}-${m[3]}`)
  }
}
if (!arquivos) throw new Error('nenhuma gravação; rode antes dados/src/transito/gerar.ts para copiar do R2')

const f = calcular(medida.porLinha(), tabela, sublinha)
const v = validar(medida, tabela, sublinha)
const medidas = Object.values(f.linhas)
const resultado = {
  geradoEm: new Date().toISOString(),
  dias: [...dias].toSorted(),
  referenciaGtfs: dia,
  parametros: PARAMETROS,
  cidade: f.cidade,
  validacao: v,
  linhas: f.linhas,
}
await mkdir(dirname(saida), { recursive: true })
await writeFile(saida, jsonPrettier(resultado))

const pct = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`
console.log(`${arquivos} gravações (${resultado.dias.join(', ')}), ${medida.usados} pares usados`)
console.log(`descartados: ${JSON.stringify(medida.descartados)}`)
for (const p of PICOS)
  console.log(`${p}: fator da cidade ${f.cidade[p]}; ${medidas.filter((x) => x[p]).length} sublinhas medidas`)
console.log('validação (fatores de metade dos ônibus prevendo a outra metade):')
for (const [nome, e] of Object.entries(v))
  console.log(
    `  ${nome.padEnd(9)} erro médio ${(e.erro * 100).toFixed(1)}%, viés ${pct(e.vies)} (${e.amostras} amostras)`,
  )
console.log(`→ ${relative(raiz, saida)}`)
