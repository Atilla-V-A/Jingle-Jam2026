import { describe, expect, it } from 'vitest'
import type { Quad } from './layout'
import { quadMatrix } from './quad'

/** Apply a CSS matrix3d (column-major) to a 2D point. */
function apply(m: string, x: number, y: number) {
  const v = m.slice(9, -1).split(',').map(Number)
  const X = v[0] * x + v[4] * y + v[12]
  const Y = v[1] * x + v[5] * y + v[13]
  const W = v[3] * x + v[7] * y + v[15]
  return [X / W, Y / W]
}

describe('quadMatrix', () => {
  it.each<[string, Quad]>([
    ['perspective', [[268, 584], [467, 561], [508, 687], [284, 701]]],
    ['trapezoid', [[648, 673], [952, 673], [982, 790], [616, 790]]],
    ['rectangle', [[10, 20], [110, 20], [110, 70], [10, 70]]],
  ])('%s maps element corners onto the quad', (_, q) => {
    const m = quadMatrix(200, 100, q)
    const corners = [[0, 0], [200, 0], [200, 100], [0, 100]]
    corners.forEach(([x, y], i) => {
      const [X, Y] = apply(m, x, y)
      expect(X).toBeCloseTo(q[i][0], 3)
      expect(Y).toBeCloseTo(q[i][1], 3)
    })
  })
})
