// Leitor mínimo de .zip: Central Directory + inflateRaw, em fluxo (stop_times tem ~500 MB descompactado).

import { closeSync, createReadStream, fstatSync, openSync, readSync } from 'node:fs'
import { createInterface } from 'node:readline'
import type { Readable } from 'node:stream'
import { createInflateRaw } from 'node:zlib'

interface Entrada {
  nome: string
  metodo: number
  tamanho: number
  inicioLocal: number
}

function ler(fd: number, pos: number, n: number): Buffer {
  const b = Buffer.alloc(n)
  readSync(fd, b, 0, n, pos)
  return b
}

export function listarZip(caminho: string): Map<string, Entrada> {
  const fd = openSync(caminho, 'r')
  try {
    const total = fstatSync(fd).size
    const cauda = Math.min(total, 65557)
    const fim = ler(fd, total - cauda, cauda)
    const eocd = fim.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
    if (eocd < 0) throw new Error(`${caminho}: não é zip`)
    const qtd = fim.readUInt16LE(eocd + 10)
    const tamCd = fim.readUInt32LE(eocd + 12)
    const posCd = fim.readUInt32LE(eocd + 16)
    const cd = ler(fd, posCd, tamCd)
    const entradas = new Map<string, Entrada>()
    for (let p = 0, i = 0; i < qtd; i++) {
      if (cd.readUInt32LE(p) !== 0x02014b50) throw new Error('Central Directory corrompido')
      const metodo = cd.readUInt16LE(p + 10)
      const tamanho = cd.readUInt32LE(p + 20)
      const lNome = cd.readUInt16LE(p + 28)
      const lExtra = cd.readUInt16LE(p + 30)
      const lCom = cd.readUInt16LE(p + 32)
      const inicioLocal = cd.readUInt32LE(p + 42)
      const nome = cd.toString('utf8', p + 46, p + 46 + lNome)
      entradas.set(nome.split('/').pop() ?? nome, { nome, metodo, tamanho, inicioLocal })
      p += 46 + lNome + lExtra + lCom
    }
    return entradas
  } finally {
    closeSync(fd)
  }
}

/** Fluxo descompactado de um arquivo dentro do zip. */
export function abrirNoZip(caminho: string, arquivo: string): Readable {
  const e = listarZip(caminho).get(arquivo)
  if (!e) throw new Error(`${arquivo} não está em ${caminho}`)
  const fd = openSync(caminho, 'r')
  const local = ler(fd, e.inicioLocal, 30)
  closeSync(fd)
  const inicio = e.inicioLocal + 30 + local.readUInt16LE(26) + local.readUInt16LE(28)
  const bruto = createReadStream(caminho, { start: inicio, end: inicio + e.tamanho - 1 })
  if (e.metodo === 0) return bruto
  if (e.metodo !== 8) throw new Error(`${arquivo}: método de compressão ${e.metodo} não suportado`)
  return bruto.pipe(createInflateRaw())
}

/** Linhas de um CSV dentro do zip, uma a uma. */
export function linhasNoZip(caminho: string, arquivo: string) {
  return createInterface({ input: abrirNoZip(caminho, arquivo), crlfDelay: Infinity })
}

export async function textoNoZip(caminho: string, arquivo: string): Promise<string> {
  const partes: Buffer[] = []
  for await (const p of abrirNoZip(caminho, arquivo)) partes.push(p as Buffer)
  return Buffer.concat(partes).toString('utf8')
}
