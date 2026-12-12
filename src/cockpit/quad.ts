import type { Quad } from './layout'

/** Push each corner `by` px away from the centroid so content bleeds under the bezel (no seams). */
export function expandQuad(q: Quad, by = 2): Quad {
  const cx = q.reduce((s, p) => s + p[0], 0) / 4
  const cy = q.reduce((s, p) => s + p[1], 0) / 4
  return q.map(([x, y]) => {
    const dx = x - cx
    const dy = y - cy
    const len = Math.hypot(dx, dy) || 1
    return [x + (dx / len) * by, y + (dy / len) * by]
  }) as Quad
}

/**
 * CSS matrix3d that maps a w×h element (transform-origin 0 0, placed at 0,0) onto quad q.
 * Projective square-to-quad mapping (Heckbert), scaled by the element size.
 */
export function quadMatrix(w: number, h: number, q: Quad): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
  const sx = x0 - x1 + x2 - x3
  const sy = y0 - y1 + y2 - y3
  let a: number, b: number, c: number, d: number, e: number, f: number, g: number, hh: number
  if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) {
    a = x1 - x0; b = x2 - x1; c = x0
    d = y1 - y0; e = y2 - y1; f = y0
    g = 0; hh = 0
  } else {
    const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2
    const den = dx1 * dy2 - dx2 * dy1
    g = (sx * dy2 - dx2 * sy) / den
    hh = (dx1 * sy - sx * dy1) / den
    a = x1 - x0 + g * x1; b = x3 - x0 + hh * x3; c = x0
    d = y1 - y0 + g * y1; e = y3 - y0 + hh * y3; f = y0
  }
  // column-major
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1]
  return `matrix3d(${m.map((v) => +v.toPrecision(12)).join(',')})`
}
