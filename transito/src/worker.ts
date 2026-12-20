// Cloudflare Worker: a cada minuto do cron, se for hora de gravar, guarda o feed no R2.
import { ehHoraDeGravar } from './calendario.ts'
import { gravarMinuto } from './gravar.ts'

export interface Env {
  FEED: R2Bucket
  /** "sim" grava fora da janela (teste com `wrangler dev`) */
  GRAVAR_SEMPRE?: string
  /** "nao" grava o CSV sem gzip (~3,4× maior), se a compressão passar do limite de CPU */
  COMPRIMIR?: string
}

export default {
  async scheduled(controller, env) {
    // O cron já limita a dias 1–7 e 6h–20h; aqui saem fim de semana e feriado, sem buscar nada.
    if (env.GRAVAR_SEMPRE !== 'sim' && !ehHoraDeGravar(controller.scheduledTime)) return
    // Erro lançado aparece como falha do cron no painel e no `wrangler tail`.
    await gravarMinuto(env.FEED, controller.scheduledTime, { comprimir: env.COMPRIMIR !== 'nao' })
  },
} satisfies ExportedHandler<Env>
