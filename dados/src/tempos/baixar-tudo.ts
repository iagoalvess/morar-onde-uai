// Só baixa as fontes (útil para encher o cache antes de gerar): node dados/src/tempos/baixar-tudo.ts
import { URLS, baixar, baixarBairrosPbh } from './baixar.ts'

await Promise.all([
  baixar(URLS.gtfs, 'GTFSBHTRANS.zip'),
  baixar(URLS.curvas, 'curva_de_nivel_5m.json'),
  baixar(URLS.metro, 'estacao-metro.json'),
  baixar(URLS.osm, 'sudeste.osm.pbf'),
  baixarBairrosPbh(),
])
console.log('tudo baixado')
