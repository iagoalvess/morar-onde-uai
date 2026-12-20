// Aluguel estimado a partir do preço de venda (ITBI), calibrado pelo FipeZAP.
//
// Não existe dado aberto de aluguel por bairro em BH. O FipeZAP publica o aluguel anunciado (R$/m²/mês) de
// alguns bairros; dividimos pelo R$/m² de venda do ITBI no mesmo bairro e usamos a mediana dessa razão (K)
// para toda a cidade: aluguel/m² ≈ venda/m² × K.
//
// Para atualizar (todo mês): troque `referencia`, `fonte` e os valores abaixo pelos do último FipeZAP
// Locação Residencial de BH e rode `npm run gerar`. Os testes conferem o erro deixando um bairro de fora.

export const FIPEZAP = {
  referencia: '2026-08',
  fonte:
    'FipeZAP Locação Residencial, agosto de 2026, R$/m²/mês por bairro de Belo Horizonte (divulgado pelo Diário do Comércio)',
  mediaBH: 50.38,
  bairros: {
    'Santo Agostinho': 73.4,
    Savassi: 69.0,
    Belvedere: 68.2,
    Lourdes: 68.0,
    Funcionários: 62.2,
    Buritis: 53.1,
    Serra: 47.6,
    Sion: 44.7,
    Gutierrez: 43.0,
    'Santo Antônio': 40.2,
  } as Record<string, number>,
}

export type Par = { nome: string; aluguel: number; venda: number }

const med = (v: number[]) => {
  const s = v.toSorted((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/** K = mediana de aluguel/venda nos bairros calibrados. */
export const calcularK = (pares: Par[]): number => med(pares.map((p) => p.aluguel / p.venda))

/** Erro de cada bairro quando o K é calculado sem ele (validação deixando um de fora). */
export const errosDeixandoUmDeFora = (pares: Par[]) =>
  pares.map((p, i) => {
    const k = calcularK(pares.filter((_, j) => j !== i))
    return { nome: p.nome, erro: (p.venda * k - p.aluguel) / p.aluguel }
  })
