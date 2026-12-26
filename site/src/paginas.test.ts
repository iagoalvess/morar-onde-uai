import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import type { Dados } from './lib/dados.ts'
import { slug } from './lib/nomes.ts'
import { cabeca, comPagina, descricao, fichaDe } from './paginas.tsx'

const ler = (p: string) => JSON.parse(readFileSync(new URL('../public/dados/' + p, import.meta.url), 'utf8'))
const d = {
  bairros: ler('bairros.json'),
  indice: ler('tempos/indice.json'),
  lugares: [],
  exemplo: false,
} as Dados
const todos = comPagina(d.bairros.bairros)

test('cada bairro tem um endereço só dele', () => {
  expect(slug('Santa Efigênia')).toBe('santa-efigenia')
  expect(new Set(todos.map((b) => slug(b.nome))).size).toBe(todos.length)
})

test('ficha de todos os bairros: aluguel e venda, sem trajetos e sem dado quebrado', () => {
  for (const b of todos) {
    const f = fichaDe(b, d)
    expect(f.map((x) => x.titulo).slice(0, 3)).toEqual(['Aluguel estimado', 'Preço de venda', 'Segurança'])
    expect(f.some((x) => x.titulo === 'Trajetos')).toBe(false)
    expect(JSON.stringify(f) + descricao(b)).not.toMatch(/undefined|NaN|null,|Infinity|\[object/)
  }
})

test('cabeçalho: troca tudo ou acusa que o index.html mudou', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const p = cabeca(html, 'T "x"', 'D', 'https://morar.lab31.com.br/bairro/sion')
  expect(p).toContain('<title>T &quot;x&quot;</title>')
  expect(p).toContain('<link rel="canonical" href="https://morar.lab31.com.br/bairro/sion" />')
  expect(cabeca(html, 'T', 'D', null)).toContain('noindex')
  expect(() => cabeca('<title>só isto</title>', 'T', 'D', null)).toThrow('index.html mudou')
})
