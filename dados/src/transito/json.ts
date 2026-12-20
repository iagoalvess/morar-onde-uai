// JSON no formato que o Prettier do projeto aceita (largura 110): o que cabe numa linha fica numa
// linha, o resto abre um item por linha. Assim fatores.json passa no `prettier --check` e cada
// célula ocupa uma linha só, o que deixa o diff legível.
const LARGURA = 110

function emLinha(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(emLinha).join(', ')}]`
  if (v !== null && typeof v === 'object') {
    const pares = Object.entries(v).filter(([, x]) => x !== undefined)
    return pares.length === 0
      ? '{}'
      : `{ ${pares.map(([k, x]) => `${JSON.stringify(k)}: ${emLinha(x)}`).join(', ')} }`
  }
  return JSON.stringify(v)
}

function formatar(v: unknown, recuo: string, ocupado: number): string {
  const linha = emLinha(v)
  // +1 da vírgula que pode vir depois
  if (ocupado + linha.length + 1 <= LARGURA || v === null || typeof v !== 'object') return linha
  const dentro = `${recuo}  `
  if (Array.isArray(v)) {
    if (v.length === 0) return '[]'
    return `[\n${v.map((x) => dentro + formatar(x, dentro, dentro.length)).join(',\n')}\n${recuo}]`
  }
  const pares = Object.entries(v).filter(([, x]) => x !== undefined)
  if (pares.length === 0) return '{}'
  const itens = pares.map(([k, x]) => {
    const chave = `${JSON.stringify(k)}: `
    return dentro + chave + formatar(x, dentro, dentro.length + chave.length)
  })
  return `{\n${itens.join(',\n')}\n${recuo}}`
}

export const jsonPrettier = (v: unknown) => `${formatar(v, '', 0)}\n`
