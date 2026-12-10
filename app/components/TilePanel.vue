<script setup lang="ts">
/**
 * A modular tile panel after Athos Bulcão: few modules, many compositions.
 * Deterministic per seed so SSR and client agree; hovering turns a tile a quarter.
 */
const props = withDefaults(defineProps<{ cols: number, rows: number, seed?: number, density?: number }>(), {
  seed: 7,
  density: 0.82
})

const mulberry = (a: number) => () => {
  a |= 0; a = (a + 0x6D2B79F5) | 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

interface Tile { m: number, r: number, inv: boolean, gold: boolean }

const build = (seed: number): Tile[] => {
  const rnd = mulberry(seed)
  return Array.from({ length: props.cols * props.rows }, () => {
    const plain = rnd() > props.density
    return {
      m: plain ? 4 : Math.floor(rnd() * 4),
      r: Math.floor(rnd() * 4) * 90,
      inv: rnd() > 0.5,
      gold: rnd() > 0.965
    }
  })
}

const tiles = ref<Tile[]>(build(props.seed))
watch(() => props.seed, s => { tiles.value = build(s) })

const turn = (i: number) => { const tl = tiles.value[i]; if (tl) tl.r += 90 }
</script>

<template>
  <div class="panel" :style="{ '--cols': cols }" aria-hidden="true">
    <span
      v-for="(tl, i) in tiles"
      :key="i"
      class="tile"
      :class="{ inv: tl.inv, gold: tl.gold }"
      :style="{ '--r': `${tl.r}deg` }"
      @pointerenter="turn(i)"
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path v-if="tl.m === 0" d="M0 0H100A100 100 0 0 1 0 100Z" />
        <path v-else-if="tl.m === 1" d="M0 0H100L0 100Z" />
        <path v-else-if="tl.m === 2" d="M0 100A50 50 0 0 1 100 100Z M0 0H100V18H0Z" />
        <path v-else-if="tl.m === 3" d="M0 0H50V100H0Z M75 50A25 25 0 1 1 74.9 50Z" />
      </svg>
    </span>
  </div>
</template>

<style scoped lang="scss">
.panel {
  display: grid;
  grid-template-columns: repeat(var(--cols), 1fr);
  gap: 2px;
  background: #D9DEE8; // grout
}
.tile {
  aspect-ratio: 1;
  background: #F5F7FA;
  color: #0E3A8C;
  overflow: hidden;
  &.inv { background: #0E3A8C; color: #F5F7FA; }
  &.gold { color: #E9B21A; }
  svg {
    width: 100%; height: 100%; display: block;
    transform: rotate(var(--r));
    transition: transform .7s cubic-bezier(0.16, 1, 0.3, 1);
    path { fill: currentColor; }
  }
  @media (prefers-reduced-motion: reduce) { svg { transition: none; } }
}
</style>
