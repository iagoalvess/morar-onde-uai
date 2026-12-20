// Referências de aluguel: carrega o arquivo src/aluguel/referencias-AAAA-MM.json mais recente.
// O modelo fica em src/aluguel/modelo.ts; como atualizar, em DADOS.md (seção "aluguel").

import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Referencias } from './aluguel/modelo.ts'

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'aluguel')
const ARQUIVO = readdirSync(DIR)
  .filter((n) => /^referencias-\d{4}-\d{2}\.json$/.test(n))
  .toSorted()
  .at(-1)
if (!ARQUIVO) throw new Error('Falta src/aluguel/referencias-AAAA-MM.json')

export const REF_ALUGUEL = JSON.parse(readFileSync(join(DIR, ARQUIVO), 'utf8')) as Referencias
export const ARQUIVO_ALUGUEL = ARQUIVO

/** Os 10 bairros do FipeZAP, usados como conferência externa (outra fonte que a dos anúncios). */
export const FIPEZAP = REF_ALUGUEL.fipezap

export type Par = { nome: string; aluguel: number; venda: number }

const med = (v: number[]) => {
  const s = v.toSorted((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/** K = mediana de aluguel/venda nos pares. */
export const calcularK = (pares: Par[]): number => med(pares.map((p) => p.aluguel / p.venda))

/** Erro de cada bairro quando o K é calculado sem ele (validação deixando um de fora). */
export const errosDeixandoUmDeFora = (pares: Par[]) =>
  pares.map((p, i) => {
    const k = calcularK(pares.filter((_, j) => j !== i))
    return { nome: p.nome, erro: (p.venda * k - p.aluguel) / p.aluguel }
  })
