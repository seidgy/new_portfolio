<script setup lang="ts">
/**
 * Kinetic azulejo field (after Athos Bulcão), drawn on canvas.
 * - Optional `lines`: words set in tiles with a 5×7 module font; the name is made of the system.
 * - Pointer: tiles turn a quarter in a ripple from the cursor.
 * - Click / recompose(): a shockwave re-deals the modules.
 * - `ambient`: while true, a few field tiles at a time turn a slow quarter, at random.
 * - `mix` (0..1): 1 = name legible on a quiet field, 0 = name dissolved into the full-contrast panel.
 * Pauses when off-screen; renders a still, composed frame under reduced motion.
 */
const props = withDefaults(defineProps<{
  lines?: string[]
  mix?: number
  tile?: number        // target tile size in CSS px (desktop)
  intro?: boolean
  seed?: number
  ambient?: boolean
}>(), { lines: () => [], mix: 1, tile: 36, intro: true, seed: 11, ambient: false })

const canvas = ref<HTMLCanvasElement | null>(null)
defineExpose({ recompose: () => shock(null) })

const C = {
  glaze: '#F5F7FA', blue: '#0E3A8C', blueHi: '#1B4CA6', pale: '#D5DDEE', paleBg: '#EEF2F8', gold: '#E9B21A', grout: '#D9DEE8'
}
const MOTIFS = [
  'M0 0H100A100 100 0 0 1 0 100Z',
  'M0 0H100L0 100Z',
  'M0 100A50 50 0 0 1 100 100Z M0 0H100V18H0Z',
  'M0 0H50V100H0Z M75 50A25 25 0 1 1 74.9 50Z'
]
let paths: Path2D[] = []

const FONT: Record<string, string[]> = {
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....']
}

interface Tile {
  m: number; rot: number; target: number; spin: number; inv: boolean; gold: boolean
  letter: boolean; corner: number // -1 none, else rotation index for a rounded letter corner
  delay: number; pulse: number; lastRipple: number; cx: number; cy: number
}

let tiles: Tile[] = []
let cols = 0, rows = 0, size = 0, offX = 0, offY = 0, dpr = 1, w = 0, h = 0
let rnd = mulberry(props.seed)
let raf = 0, running = false, visible = true, startT = 0
let reduce = false
let ripples: { id: number, x: number, y: number, t: number, reshuffle: boolean, speed: number }[] = []
let rippleId = 0
let lastCell = -1
let io: IntersectionObserver | null = null
let drift: ReturnType<typeof setInterval> | null = null

// ambient drift: one field tile every ~320ms eases a quarter turn either way, slowly
function driftOnce() {
  if (!visible || !tiles.length) return
  if (props.intro && performance.now() - startT < 1800) return // let the assembly wave finish
  for (let tries = 0; tries < 6; tries++) {
    const tl = tiles[Math.floor(Math.random() * tiles.length)]!
    if (tl.letter || tl.m === 4 || Math.abs(tl.target - tl.rot) > 0.3) continue
    tl.target += Math.random() < 0.5 ? 90 : -90
    tl.spin = 0.045
    kick()
    return
  }
}
function syncDrift() {
  const on = props.ambient && !reduce && running
  if (on && !drift) drift = setInterval(driftOnce, 320)
  else if (!on && drift) { clearInterval(drift); drift = null }
}
let ro: ResizeObserver | null = null

function mulberry(a: number) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function layout() {
  const el = canvas.value
  if (!el) return
  // measure the host, never the canvas: its bitmap size must not feed back into layout
  const host = el.parentElement!
  w = host.clientWidth; h = host.clientHeight
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  el.width = Math.round(w * dpr); el.height = Math.round(h * dpr)

  // tile size: big enough to read, small enough that the longest word fits with a 1-tile margin
  const longest = Math.max(0, ...props.lines.map(l => l.length * 6 - 1))
  const narrow = w < 768
  const fitByWord = longest ? Math.floor(w / (longest + (narrow ? 4 : 2))) : props.tile
  size = Math.max(9, Math.min(props.tile, fitByWord))
  cols = Math.ceil(w / size) + 1
  rows = Math.ceil(h / size) + 1
  offX = Math.floor((w - cols * size) / 2)
  offY = 0

  // letter mask
  const mask = new Map<number, number>()
  if (props.lines.length) {
    const blockH = props.lines.length * 7 + (props.lines.length - 1) * 2
    const startRow = Math.max(1, Math.floor((rows - blockH) * 0.42))
    const startCol = narrow
      ? Math.max(1, Math.round((cols - longest) / 2))
      : Math.max(1, Math.round(((w - offX) / size - (longest)) / 2 * 0.25) + 1)
    props.lines.forEach((word, li) => {
      word.toUpperCase().split('').forEach((ch, ci) => {
        const glyph = FONT[ch] || FONT[' ']!
        glyph.forEach((rowStr, gy) => {
          rowStr.split('').forEach((px, gx) => {
            if (px !== '#') return
            const c = startCol + ci * 6 + gx
            const rr = startRow + li * 9 + gy
            const on = (x: number, y: number) => (glyph[y]?.[x] === '#')
            // round outer corners with the quarter-circle module, like a glazed letter
            let corner = -1
            // index = quarter turns of a tile whose top-left corner is rounded
            if (!on(gx - 1, gy) && !on(gx, gy - 1) && !on(gx - 1, gy - 1)) corner = 0
            else if (!on(gx + 1, gy) && !on(gx, gy - 1) && !on(gx + 1, gy - 1)) corner = 1
            else if (!on(gx + 1, gy) && !on(gx, gy + 1) && !on(gx + 1, gy + 1)) corner = 2
            else if (!on(gx - 1, gy) && !on(gx, gy + 1) && !on(gx - 1, gy + 1)) corner = 3
            // only round the genuinely exposed corners
            if (corner >= 0 && (on(gx + 1, gy) || on(gx - 1, gy)) && (on(gx, gy + 1) || on(gx, gy - 1))) corner = -1
            mask.set(rr * cols + c, corner)
          })
        })
      })
    })
  }

  rnd = mulberry(props.seed)
  const ccx = cols * 0.3, ccy = rows * 0.5
  tiles = Array.from({ length: cols * rows }, (_, i) => {
    const x = i % cols, y = Math.floor(i / cols)
    const r0 = Math.floor(rnd() * 4) * 90
    return {
      m: rnd() > 0.86 ? 4 : Math.floor(rnd() * 4),
      rot: r0, target: r0, spin: 0.14,
      inv: rnd() > 0.5, gold: rnd() > 0.972,
      letter: mask.has(i), corner: mask.get(i) ?? -1,
      delay: Math.hypot(x - ccx, (y - ccy) * 1.3) * 18 + rnd() * 120,
      pulse: 0, lastRipple: 0,
      cx: offX + x * size + size / 2, cy: offY + y * size + size / 2
    }
  })
  draw(performance.now())
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 4)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16)
  const r = Math.round(lerp(pa >> 16, pb >> 16, t)), g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t)), bl = Math.round(lerp(pa & 255, pb & 255, t))
  return `rgb(${r},${g},${bl})`
}

function draw(now: number) {
  const el = canvas.value
  if (!el) return
  const ctx = el.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = C.grout
  ctx.fillRect(0, 0, w, h)

  const mix = Math.max(0, Math.min(1, props.mix))
  const introT = props.intro && !reduce ? now - startT : 1e9
  const gap = size > 20 ? 2 : 1
  let animating = false

  // ripples
  for (const rp of ripples) {
    const el2 = now - rp.t
    for (const tl of tiles) {
      if (tl.lastRipple >= rp.id) continue
      const d = Math.hypot(tl.cx - rp.x, tl.cy - rp.y) / size
      if (rp.reshuffle || d < 4.2) {
        if (el2 > d * rp.speed) {
          tl.lastRipple = rp.id
          tl.target += 90
          tl.spin = 0.14
          tl.pulse = 1
          if (rp.reshuffle && !tl.letter) { tl.m = rnd() > 0.86 ? 4 : Math.floor(rnd() * 4); tl.inv = rnd() > 0.5; tl.gold = rnd() > 0.972 }
        }
      }
    }
  }
  ripples = ripples.filter(rp => now - rp.t < 4000)

  for (let i = 0; i < tiles.length; i++) {
    const tl = tiles[i]!
    const x = offX + (i % cols) * size, y = offY + Math.floor(i / cols) * size
    // intro assemble
    let s = 1
    if (introT < tl.delay + 900) {
      s = easeOut(Math.max(0, Math.min(1, (introT - tl.delay) / 900)))
      animating = true
    }
    // rotation spring-ish
    if (Math.abs(tl.target - tl.rot) > 0.3) { tl.rot = reduce ? tl.target : lerp(tl.rot, tl.target, tl.spin); animating = true } else tl.rot = tl.target
    if (tl.pulse > 0.01) { tl.pulse *= 0.9; animating = true } else tl.pulse = 0
    s *= 1 - tl.pulse * 0.22
    if (s <= 0.001) continue

    // colors: field quiet while the name reads (mix=1), full panel when mix=0
    let bg: string, fg: string
    if (tl.letter) {
      bg = mixHex(tl.inv ? C.blue : C.glaze, C.blue, mix)
      fg = mixHex(tl.gold ? C.gold : (tl.inv ? C.glaze : C.blue), C.blueHi, mix)
    } else {
      const fullBg = tl.inv ? C.blue : C.glaze
      const fullFg = tl.gold ? C.gold : (tl.inv ? C.glaze : C.blue)
      bg = mixHex(fullBg, C.paleBg, mix)
      fg = mixHex(fullFg, C.pale, mix)
    }

    const half = (size - gap) / 2
    ctx.save()
    ctx.translate(x + size / 2, y + size / 2)
    ctx.scale(s, s)
    ctx.fillStyle = bg
    // letter corners round off with the quarter module
    if (tl.letter && tl.corner >= 0 && mix > 0.5) {
      ctx.fillStyle = mixHex(C.paleBg, C.paleBg, 0)
      ctx.fillRect(-half, -half, half * 2, half * 2)
      ctx.rotate((tl.corner * 90 * Math.PI) / 180)
      ctx.scale((half * 2) / 100, (half * 2) / 100)
      ctx.translate(-50, -50)
      ctx.fillStyle = bg
      ctx.beginPath(); ctx.moveTo(100, 100); ctx.lineTo(0, 100); ctx.arc(100, 100, 100, Math.PI, Math.PI * 1.5); ctx.closePath(); ctx.fill()
      ctx.restore()
      continue
    }
    ctx.fillRect(-half, -half, half * 2, half * 2)
    if (tl.m < 4) {
      ctx.rotate((tl.rot * Math.PI) / 180)
      ctx.scale((half * 2) / 100, (half * 2) / 100)
      ctx.translate(-50, -50)
      ctx.fillStyle = fg
      ctx.fill(paths[tl.m]!)
    }
    ctx.restore()
  }
  return animating || ripples.length > 0
}

function loop(now: number) {
  const busy = draw(now)
  if (running && visible && (busy || dirty)) { dirty = false; raf = requestAnimationFrame(loop) } else { raf = 0 }
}
let dirty = false
function kick() { dirty = true; if (!raf && visible) raf = requestAnimationFrame(loop) }

function shock(e: { x: number, y: number } | null) {
  if (reduce) { // still recompose, without the wave
    for (const tl of tiles) if (!tl.letter) { tl.m = rnd() > 0.86 ? 4 : Math.floor(rnd() * 4); tl.inv = rnd() > 0.5; tl.target += 90 }
    draw(performance.now()); return
  }
  ripples.push({ id: ++rippleId, x: e?.x ?? w * 0.5, y: e?.y ?? h * 0.5, t: performance.now(), reshuffle: true, speed: 26 })
  kick()
}

function onMove(ev: PointerEvent) {
  if (reduce || ev.pointerType === 'touch') return
  const r = canvas.value!.getBoundingClientRect()
  const x = ev.clientX - r.left, y = ev.clientY - r.top
  const cell = Math.floor((y - offY) / size) * cols + Math.floor((x - offX) / size)
  if (cell === lastCell) return
  lastCell = cell
  ripples.push({ id: ++rippleId, x, y, t: performance.now(), reshuffle: false, speed: 55 })
  kick()
}
function onClick(ev: MouseEvent) {
  const r = canvas.value!.getBoundingClientRect()
  shock({ x: ev.clientX - r.left, y: ev.clientY - r.top })
}

watch(() => props.mix, () => kick())
watch(() => props.ambient, () => syncDrift())

onMounted(() => {
  reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  paths = MOTIFS.map(d => new Path2D(d))
  startT = performance.now()
  running = true
  layout()
  kick()
  ro = new ResizeObserver(() => { layout(); kick() })
  ro.observe(canvas.value!.parentElement!)
  io = new IntersectionObserver(([en]) => { visible = !!en?.isIntersecting; if (visible) kick() })
  io.observe(canvas.value!)
  syncDrift()
})
onUnmounted(() => { running = false; if (drift) clearInterval(drift); cancelAnimationFrame(raf); ro?.disconnect(); io?.disconnect() })
</script>

<template>
  <canvas
    ref="canvas"
    class="tile-canvas"
    aria-hidden="true"
    @pointermove="onMove"
    @click="onClick"
  />
</template>

<style scoped>
.tile-canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; max-width: 100%; cursor: crosshair; touch-action: pan-y; }
</style>
