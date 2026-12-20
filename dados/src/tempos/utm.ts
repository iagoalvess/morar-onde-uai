// SIRGAS 2000 / UTM 23S (EPSG:31983) ↔ lat/lon. GRS80 ≈ WGS84 (diferença de milímetros).
// Fórmulas de Snyder (USGS, "Map Projections — A Working Manual", 1987).

const a = 6378137
const f = 1 / 298.257222101
const e2 = f * (2 - f)
const ep2 = e2 / (1 - e2)
const k0 = 0.9996
const lon0 = (-45 * Math.PI) / 180
const FE = 500000
const FN = 10000000
const rad = Math.PI / 180

function meridiano(phi: number): number {
  const e4 = e2 * e2
  const e6 = e4 * e2
  return (
    a *
    ((1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * phi -
      ((3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * phi) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * phi) -
      ((35 * e6) / 3072) * Math.sin(6 * phi))
  )
}

export function paraUtm(lat: number, lon: number): [number, number] {
  const phi = lat * rad
  const s = Math.sin(phi)
  const c = Math.cos(phi)
  const t = Math.tan(phi)
  const N = a / Math.sqrt(1 - e2 * s * s)
  const T = t * t
  const C = ep2 * c * c
  const A = (lon * rad - lon0) * c
  const M = meridiano(phi)
  const e =
    FE + k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5) / 120)
  const n =
    FN +
    k0 *
      (M +
        N *
          t *
          ((A * A) / 2 +
            ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 +
            ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6) / 720))
  return [e, n]
}

export function deUtm(e: number, n: number): [number, number] {
  const M = (n - FN) / k0
  const mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256))
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2))
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu)
  const s = Math.sin(phi1)
  const c = Math.cos(phi1)
  const t = Math.tan(phi1)
  const N1 = a / Math.sqrt(1 - e2 * s * s)
  const R1 = (a * (1 - e2)) / (1 - e2 * s * s) ** 1.5
  const T1 = t * t
  const C1 = ep2 * c * c
  const D = (e - FE) / (N1 * k0)
  const lat =
    phi1 -
    ((N1 * t) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6) / 720)
  const lon =
    lon0 +
    (D -
      ((1 + 2 * T1 + C1) * D ** 3) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5) / 120) /
      c
  return [lat / rad, lon / rad]
}
