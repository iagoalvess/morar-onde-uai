export const semAcento = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/** O nome como aparece num endereço: "Santa Efigênia" vira "santa-efigenia". */
export const slug = (nome: string) =>
  semAcento(nome)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
