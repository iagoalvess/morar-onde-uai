// Leitura de CSV do GTFS. Copiado de cade-o-busao/dados/src/gtfs.ts (mesmo autor), só o que é usado aqui.

export type Registro = Record<string, string>

/** Divide uma linha de CSV respeitando aspas ("Rua Oeste, 519"). */
export function dividirCsv(linha: string, separador = ','): string[] {
  if (!linha.includes('"')) return linha.split(separador)
  const campos: string[] = []
  let atual = ''
  let entreAspas = false
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i]
    if (entreAspas) {
      if (c === '"' && linha[i + 1] === '"') {
        atual += '"'
        i++
      } else if (c === '"') entreAspas = false
      else atual += c
    } else if (c === '"') entreAspas = true
    else if (c === separador) {
      campos.push(atual)
      atual = ''
    } else atual += c
  }
  campos.push(atual)
  return campos
}

/** CSV pequeno inteiro (com cabeçalho) em registros. */
export function lerCsv(texto: string, separador = ','): Registro[] {
  const linhas = texto.replace(/^\uFEFF/, '').split(/\r?\n/)
  const cabecalho = dividirCsv(linhas[0] ?? '', separador).map((c) => c.trim())
  const registros: Registro[] = []
  for (const linha of linhas.slice(1)) {
    if (linha.trim() === '') continue
    const campos = dividirCsv(linha, separador)
    const registro: Registro = {}
    cabecalho.forEach((nome, i) => (registro[nome] = campos[i] ?? ''))
    registros.push(registro)
  }
  return registros
}

/** "25:10:30" → segundos desde 0h do dia de serviço (pode passar de 86400). */
export function segundos(hora: string): number {
  const [h = 0, m = 0, s = 0] = hora.trim().split(':').map(Number)
  return h * 3600 + m * 60 + s
}
