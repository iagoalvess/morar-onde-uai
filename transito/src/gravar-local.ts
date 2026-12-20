// Gravador local, para desenvolver sem a Cloudflare: o mesmo código do Worker, gravando em
// transito/brutos/AAAA/MM/DD/hh/mm.csv.gz (fora do git). Grava a qualquer hora.
//   node transito/src/gravar-local.ts [horas=2] [pasta=transito/brutos]
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { gravarMinuto, type Destino } from './gravar.ts'

const horas = Number(process.argv[2] ?? 2)
const pasta = resolve(process.argv[3] ?? join(import.meta.dirname, '..', 'brutos'))

const destino: Destino = {
  async put(chave, corpo) {
    const arquivo = join(pasta, chave)
    await mkdir(dirname(arquivo), { recursive: true })
    await writeFile(arquivo, new Uint8Array(corpo))
  },
}

const fim = Date.now() + horas * 3_600_000
while (Date.now() < fim) {
  const agora = Date.now()
  try {
    const g = await gravarMinuto(destino, agora)
    // oxlint-disable-next-line no-console
    console.log(`${g.chave}  ${(g.bytes / 1024).toFixed(0)} KB → ${(g.gravados / 1024).toFixed(0)} KB`)
  } catch (erro) {
    // oxlint-disable-next-line no-console
    console.error(new Date().toISOString(), erro instanceof Error ? erro.message : erro)
  }
  // Próximo minuto cheio, como o cron.
  await new Promise((r) => setTimeout(r, 60_000 - (Date.now() % 60_000) + 500))
}
