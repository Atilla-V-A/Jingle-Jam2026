/**
 * Cockpit geometry in artwork pixels. The stage is a fixed 1600×900 box (same as
 * public/cockpit.webp) scaled to cover the viewport, so these numbers map 1:1 onto the art.
 * Screen quads were measured from the painted bezels; their interiors are cut out of the art
 * and live content is rendered behind it, so bezels, chairs and lights sit in front naturally.
 */
export type Pt = [number, number]
export type Quad = [Pt, Pt, Pt, Pt] // top-left, top-right, bottom-right, bottom-left

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const STAGE_W = 1600
export const STAGE_H = 900

export const SCREENS = {
  center: [[648, 673], [952, 673], [982, 790], [616, 790]],
  left: [[268, 584], [467, 561], [508, 687], [284, 701]],
  right: [[1130, 560], [1330, 583], [1323, 693], [1094, 680]],
  farLeft: [[70, 671], [162, 646], [190, 731], [99, 761]],
  farRight: [[1434, 648], [1526, 669], [1499, 762], [1407, 730]],
} satisfies Record<string, Quad>

export const RECTS = {
  /** whole centre window glass (behind the art; pillars and lights overlap its edges) */
  windowGlass: { x: 360, y: 140, w: 880, h: 414 },
  /** part of the centre window that is never covered by pillars or hanging lights */
  windowSafe: { x: 474, y: 206, w: 652, h: 336 },
  /** ceiling chips either side of the clock: undo / reset / sound */
  ceilLeft: { x: 478, y: 46, w: 150, h: 32 },
  ceilRight: { x: 972, y: 46, w: 150, h: 32 },
  /** dashboard band under the window: room navbar, split around the projector beam */
  navLeft: { x: 543, y: 557, w: 172, h: 40 },
  navRight: { x: 885, y: 557, w: 116, h: 40 },
  /** the console's own key, apart from the room keys */
  consoleKey: { x: 1010, y: 551, w: 80, h: 50 },
  /** Miku hologram standing in the projector beam */
  holo: { x: 610, y: 240, w: 380, h: 360 }, // 1:1 with the Miku video crop, bottom on the projector
  /** Miku's chat hologram (front layer): rises out of the projector, stays clear of the room keys */
  chat: { x: 190, y: 92, w: 1220, h: 500 },
  /** projector pad */
  pad: { x: 715, y: 600, w: 170, h: 42 },
  /** Earth seen through the left window */
  earth: { x: 40, y: 330, w: 320, h: 320 },
} satisfies Record<string, Rect>

export const rectStyle = (r: Rect) => ({ left: r.x, top: r.y, width: r.w, height: r.h })
