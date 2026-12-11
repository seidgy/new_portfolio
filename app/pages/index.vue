<script setup lang="ts">
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'

const { t, locale } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const { cases, stats, playbooks, story, clients, email, links } = usePortfolio()
const pt = computed(() => locale.value === 'pt')

useHead({
  htmlAttrs: { class: 'azu-root', lang: computed(() => (locale.value === 'pt' ? 'pt-BR' : 'en')) }
})

const MOTIFS = [
  'M0 0H100A100 100 0 0 1 0 100Z',
  'M0 0H100L0 100Z',
  'M0 100A50 50 0 0 1 100 100Z M0 0H100V18H0Z',
  'M0 0H50V100H0Z M75 50A25 25 0 1 1 74.9 50Z'
]
// deterministic cover tiles for the case windows (8 × 5)
const covers = Array.from({ length: 40 }, (_, i) => ({ m: (i * 7 + 3) % 4, r: ((i * 5) % 4) * 90, inv: (i * 3) % 5 < 2 }))

const navItems = [
  { href: '#obras', key: 'nav.work' },
  { href: '#sistema', key: 'nav.services' },
  { href: '#sobre', key: 'nav.about' },
  { href: '#contato', key: 'nav.contact' }
]

const heroMix = ref(1)

const copied = ref(false)
const copyEmail = async () => {
  try { await navigator.clipboard.writeText(email) } catch {}
  copied.value = true
  setTimeout(() => (copied.value = false), 2200)
}

const disciplines = computed(() => pt.value
  ? ['Pesquisa', 'Design', 'Engenharia', 'Estratégia']
  : ['Research', 'Design', 'Engineering', 'Strategy'])

let lenis: Lenis | null = null
let mm: gsap.MatchMedia | null = null
let tick: ((time: number) => void) | null = null
const root = ref<HTMLElement | null>(null)

const scrollOn = () => {
  // with motion on, nudging past the trigger plays the intro; without it, just move down
  if (lenis) lenis.scrollTo(8, { duration: 0.4 })
  else window.scrollBy({ top: window.innerHeight * 0.9, behavior: 'smooth' })
}

onMounted(async () => {
  gsap.registerPlugin(ScrollTrigger, SplitText)
  await nextTick()

  mm = gsap.matchMedia()
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    document.documentElement.classList.add('azu-motion')

    lenis = new Lenis({ autoRaf: false, anchors: { offset: -64 } })
    lenis.on('scroll', ScrollTrigger.update)
    tick = (time: number) => lenis?.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)

    const q = gsap.utils.selector(root.value)

    /* 1 — Hero: the name dissolves into the system, then one tile opens into the statement */
    const stage = q('.hero-stage')[0] as HTMLElement
    const state = { mix: 1 }
    const tile = 36
    // the blue block is one box measured from the stage centre: it pops to a tile, then grows from there.
    // Driving numbers (not clip-path strings) keeps every frame centred; tweening the strings mixed
    // 4-value and browser-shortened 2-value insets and made the box jump to a corner.
    const box = { pop: 0, grow: 0 }
    const reveal = q('.hero-reveal')[0] as HTMLElement
    const applyClip = () => {
      const W = stage.clientWidth, H = stage.clientHeight
      const half = (tile / 2) * box.pop
      const hw = half + (W / 2 - half) * box.grow
      const hh = half + (H / 2 - half) * box.grow
      const v = Math.max(0, H / 2 - hh), hz = Math.max(0, W / 2 - hw)
      reveal.style.clipPath = `inset(${v}px ${hz}px ${v}px ${hz}px)`
    }
    applyClip()
    const statement = SplitText.create(q('.reveal-statement'), { type: 'words,lines', mask: 'lines' })
    const cue = q('.scroll-cue')

    // one authored sequence, played (not scrubbed) by the first scroll
    const intro = gsap.timeline({ paused: true })
      .to(cue, { autoAlpha: 0, y: 24, duration: 0.3, ease: 'power2.in' }, 0)
      .to(state, { mix: 0, duration: 0.95, ease: 'power2.inOut', onUpdate: () => { heroMix.value = state.mix } }, 0)
      .fromTo(box, { pop: 0 }, { pop: 1, duration: 0.28, ease: 'back.out(2.2)', onUpdate: applyClip }, 0.8)
      .fromTo(box, { grow: 0 }, { grow: 1, duration: 0.95, ease: 'expo.inOut', onUpdate: applyClip }, 1.12)
      .fromTo(statement.lines, { yPercent: 105 }, { yPercent: 0, duration: 0.9, stagger: 0.09, ease: 'expo.out' }, 1.72)
      .fromTo(q('.reveal-side > *'), { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: 'expo.out' }, 2.0)
      .call(() => lenis?.start(), [], 2.1)

    // the statement holds on screen for a short stretch before the page moves on
    ScrollTrigger.create({ trigger: q('.hero')[0], start: 'top top+=64', end: '+=70%', pin: true })

    // reloaded somewhere down the page: show the end state, don't replay or lock
    if (window.scrollY > 2) intro.progress(1)
    ScrollTrigger.create({
      start: 2, end: 'max',
      onEnter: () => {
        if (intro.progress() === 1) return
        if (intro.progress() === 0) intro.invalidate()
        lenis?.stop()
        intro.timeScale(1).play()
      },
      onLeaveBack: () => { lenis?.start(); intro.timeScale(1.8).reverse() }
    })

    /* 2 — Ribbon: disciplines run with the scroll, motifs turning as they pass */
    const ribbonST = { trigger: q('.ribbon')[0], start: 'top bottom', end: 'bottom top', scrub: 0.6 }
    gsap.to(q('.ribbon-track'), { xPercent: -50, ease: 'none', scrollTrigger: ribbonST })
    gsap.to(q('.ribbon-mark'), { rotate: 360, ease: 'none', scrollTrigger: { ...ribbonST } })

    /* 3 — Section titles set themselves character by character */
    q('.split-title').forEach((el) => {
      const s = SplitText.create(el, { type: 'chars,words', mask: 'words' })
      gsap.from(s.chars, {
        yPercent: 110, rotate: 8, duration: 1, ease: 'expo.out', stagger: 0.018,
        scrollTrigger: { trigger: el, start: 'top 82%' }
      })
    })

    /* 4 — Cases: the wall opens tile by tile as you arrive; the number is earned */
    q('.work').forEach((work, i) => {
      const w = work as HTMLElement
      gsap.to(w.querySelectorAll('.cover'), {
        rotateY: 90, scale: 0.4, opacity: 0, ease: 'power2.in',
        stagger: { grid: [5, 8], from: i % 2 ? 'end' : 'start', amount: 0.7 },
        scrollTrigger: { trigger: w, start: 'top 78%', end: 'top 18%', scrub: 0.7 }
      })
      gsap.fromTo(w.querySelector('.work-window img'), { scale: 1.25 }, {
        scale: 1, ease: 'none',
        scrollTrigger: { trigger: w, start: 'top bottom', end: 'bottom top', scrub: true }
      })
      const title = SplitText.create(w.querySelector('.work-title'), { type: 'lines', mask: 'lines' })
      gsap.from([w.querySelector('.work-client'), ...title.lines, w.querySelector('.work-desc'), w.querySelector('.work-meta')], {
        yPercent: 100, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07,
        scrollTrigger: { trigger: w, start: 'top 55%' }
      })
      const kpi = w.querySelector('.kpi-num') as HTMLElement | null
      if (kpi?.dataset.from && kpi.dataset.to) {
        const o = { v: parseFloat(kpi.dataset.from) }
        const to = parseFloat(kpi.dataset.to)
        const dec = kpi.dataset.dec ? parseInt(kpi.dataset.dec) : 0
        const suf = kpi.dataset.suffix || ''
        kpi.textContent = o.v.toFixed(dec) + suf
        gsap.to(o, {
          v: to, duration: 2.2, ease: 'power3.out',
          scrollTrigger: { trigger: w, start: 'top 45%' },
          onUpdate: () => { kpi.textContent = o.v.toFixed(dec) + suf }
        })
      }
    })

    /* 5 — Stats: each module is laid tile by tile, then the figure lands */
    q('.mod').forEach((m) => {
      const el = m as HTMLElement
      gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 85%' } })
        .from(el.querySelectorAll('.mod-tile'), { scale: 0, rotate: -90, duration: 0.6, ease: 'back.out(1.6)', stagger: { grid: [4, 4], from: 'random', amount: 0.45 } })
        .from(el.querySelector('dd'), { yPercent: 60, opacity: 0, duration: 0.8, ease: 'expo.out' }, '-=0.3')
        .from(el.querySelector('dt'), { opacity: 0, duration: 0.5 }, '-=0.5')
    })

    /* 6 — Playbook marks turn with the scroll: the same module, re-read */
    q('.play-mark').forEach((mk, i) => {
      gsap.fromTo(mk, { rotate: -180 + i * 45 }, {
        rotate: 90 * (i + 1), ease: 'none',
        scrollTrigger: { trigger: mk, start: 'top bottom', end: 'bottom top', scrub: 0.8 }
      })
    })

    /* 7 — About: the argument is read into place, word by word */
    const aboutEl = q('.about-intro')[0]
    const about = SplitText.create(aboutEl, { type: 'words' })
    gsap.fromTo(about.words, { color: '#B7C3DD' }, {
      color: '#0B1430', stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: aboutEl, start: 'top 80%', end: 'bottom 40%', scrub: true }
    })
    gsap.from(q('.about-steps li'), {
      yPercent: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.12,
      scrollTrigger: { trigger: q('.about-steps')[0], start: 'top 80%' }
    })

    /* 8 — Contact: the glazed block opens from its centre */
    gsap.from(q('.contact-block'), {
      clipPath: 'inset(50% 50% 50% 50%)', duration: 1.2, ease: 'expo.inOut',
      scrollTrigger: { trigger: q('.contact')[0], start: 'top 60%' }
    })

    document.fonts?.ready.then(() => ScrollTrigger.refresh())

    return () => {
      document.documentElement.classList.remove('azu-motion')
      reveal.style.clipPath = ''
      if (tick) gsap.ticker.remove(tick)
      lenis?.destroy(); lenis = null
    }
  })
})

onUnmounted(() => {
  mm?.revert()
})
</script>

<template>
  <div ref="root" class="azu">
    <a class="skip" href="#obras">{{ pt ? 'Pular para os cases' : 'Skip to work' }}</a>
    <header class="hd">
      <a href="#top" class="hd-logo" aria-label="Amano"><img src="/images/logo.svg" alt="amano." width="96" height="24" /></a>
      <nav class="hd-nav" :aria-label="pt ? 'Seções' : 'Sections'">
        <a v-for="n in navItems" :key="n.href" :href="n.href" class="nl">
          <span class="nl-tiles" aria-hidden="true">
            <i v-for="k in 10" :key="k" :class="{ alt: (k * 7) % 3 === 0 }" :style="{ '--d': ((k - 1) % 5) + Math.floor((k - 1) / 5) }">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" :style="{ transform: `rotate(${((k * 5) % 4) * 90}deg)` }"><path :d="MOTIFS[(k * 3) % 4]" /></svg>
            </i>
          </span>
          <span class="nl-label">{{ t(n.key) }}</span>
        </a>
      </nav>
      <div class="hd-end">
        <NuxtLink :to="switchLocalePath(pt ? 'en' : 'pt')" class="hd-lang">{{ pt ? 'EN' : 'PT' }}</NuxtLink>
        <a :href="`mailto:${email}`" class="hd-cta">{{ pt ? 'Fale comigo' : 'Get in touch' }}</a>
      </div>
    </header>

    <main id="top">
      <!-- HERO — the name is set in the system's own modules -->
      <section class="hero">
        <div class="hero-stage">
          <div class="hero-field">
          <TileCanvas class="hero-canvas" :lines="['Seidgy', 'Amano']" :mix="heroMix" :tile="36" :ambient="heroMix > 0.99" />
          <h1 class="sr-only">Seidgy Amano — {{ t('hero.sub') }}</h1>

          <button type="button" class="scroll-cue" @click="scrollOn">
            <span class="cue-in">
              <span class="cue-track" aria-hidden="true">
                <span class="cue-slot" /><span class="cue-slot" /><span class="cue-slot" />
                <svg class="cue-tile" viewBox="0 0 100 100"><path :d="MOTIFS[0]" /></svg>
              </span>
              <span class="cue-label">{{ pt ? 'Role para explorar' : 'Scroll to explore' }}</span>
            </span>
          </button>
          </div>

          <!-- one tile opens into the statement -->
          <div class="hero-reveal">
            <p class="reveal-statement">
              {{ t('hero.bring') }} <em>{{ t('hero.craftEng') }}</em> {{ t('hero.toProducts') }}.
            </p>
            <div class="reveal-side">
              <p>{{ t('hero.bio') }}</p>
              <a href="#obras" class="btn btn--light">{{ pt ? 'Ver os cases' : 'See the work' }} ↓</a>
            </div>
          </div>
        </div>
      </section>

      <!-- RIBBON -->
      <div class="ribbon" aria-hidden="true">
        <div class="ribbon-track">
          <template v-for="n in 4" :key="n">
            <span v-for="(d, i) in disciplines" :key="`${n}-${d}`" class="ribbon-item">
              {{ d }}
              <svg class="ribbon-mark" viewBox="0 0 100 100"><path :d="MOTIFS[i % 4]" /></svg>
            </span>
          </template>
        </div>
      </div>

      <!-- WORKS -->
      <section id="obras" class="works">
        <h2 class="sec-title split-title">{{ pt ? 'Problemas reais. Impacto real.' : 'Real problems. Real impact.' }}</h2>

        <article v-for="(c, i) in cases" :key="c.id" class="work" :class="{ 'work--flip': i % 2 === 1 }">
          <div class="work-wall">
            <TilePanel :cols="8" :rows="6" :seed="31 + i * 13" :density="0.74" class="work-tiles" />
            <figure class="work-window">
              <img :src="c.image" :alt="c.title" width="1024" height="682" loading="lazy" />
              <div class="covers" aria-hidden="true">
                <span v-for="(cv, k) in covers" :key="k" class="cover" :class="{ inv: cv.inv }">
                  <svg viewBox="0 0 100 100" :style="{ transform: `rotate(${cv.r}deg)` }"><path :d="MOTIFS[cv.m]" /></svg>
                </span>
              </div>
            </figure>
          </div>
          <div class="work-text">
            <p class="work-client">{{ c.client }} <span>· {{ c.discipline }}</span></p>
            <h3 class="work-title">{{ c.title }}</h3>
            <p class="work-desc">{{ c.desc }}</p>
            <div class="work-meta">
              <p class="work-kpi">
                <s v-if="c.kpiFrom">{{ c.kpiFrom }}</s>
                <span v-if="c.id === 'pelando'" class="kpi-num" data-from="1.3" data-to="4.7" data-dec="1" data-suffix="★">{{ c.kpiTo }}</span>
                <span v-else-if="c.id === 'bb'" class="kpi-num" data-from="0" data-to="60" data-suffix="M+">{{ c.kpiTo }}</span>
                <span v-else class="kpi-num">{{ c.kpiTo }}</span>
                <small>{{ c.kpiLabel }}</small>
              </p>
              <ul class="work-tags"><li v-for="tg in c.tags" :key="tg">{{ tg }}</li></ul>
              <a :href="`mailto:${email}?subject=${encodeURIComponent(c.client)}`" class="work-ask">{{ t('work.askLink') }}</a>
            </div>
          </div>
        </article>

        <div class="clients">
          <p>{{ t('trustedBy') }}</p>
          <ul><li v-for="cl in clients" :key="cl.file"><img :src="`/images/${cl.file}_logo-light.png`" :alt="cl.name" height="26" loading="lazy" /></li></ul>
        </div>
      </section>

      <!-- SYSTEM -->
      <section id="sistema" class="system">
        <div class="system-head">
          <h2 class="split-title">{{ t('services.subtitle') }}</h2>
          <p>{{ t('services.desc') }}</p>
        </div>
        <dl class="mods">
          <div v-for="(s, i) in stats" :key="s.sub" class="mod">
            <div class="mod-grid" aria-hidden="true">
              <span v-for="k in 16" :key="k" class="mod-tile" :class="{ on: (k + i * 3) % 5 === 0 }">
                <svg viewBox="0 0 100 100" :style="{ transform: `rotate(${((k + i) % 4) * 90}deg)` }"><path :d="MOTIFS[(k + i) % 4]" /></svg>
              </span>
            </div>
            <dd>{{ s.value }}</dd>
            <dt><strong>{{ s.label }}</strong> {{ s.sub }}</dt>
          </div>
        </dl>

        <h2 class="system-sub split-title">{{ t('playbooks.subtitle') }}</h2>
        <div class="plays">
          <article v-for="(p, i) in playbooks" :key="p.title" class="play">
            <svg class="play-mark" viewBox="0 0 100 100" aria-hidden="true"><path :d="MOTIFS[i]" /></svg>
            <h3>{{ p.title }}</h3>
            <p>{{ p.desc }}</p>
          </article>
        </div>
      </section>

      <!-- ABOUT -->
      <section id="sobre" class="about">
        <h2 class="split-title">{{ t('about.subtitle') }}</h2>
        <p class="about-intro">{{ t('about.desc') }}</p>
        <ol class="about-steps">
          <li v-for="(s, i) in story" :key="s.title">
            <svg viewBox="0 0 100 100" aria-hidden="true"><path :d="MOTIFS[i + 1]" /></svg>
            <h3>{{ s.title }}</h3>
            <p>{{ s.desc }}</p>
          </li>
        </ol>
      </section>

      <!-- CONTACT -->
      <section id="contato" class="contact">
        <TileCanvas class="contact-canvas" :mix="0" :tile="44" :intro="false" :seed="2024" />
        <div class="contact-block">
          <h2>{{ t('contact.subtitle.line1') }} {{ t('contact.subtitle.line2') }} {{ t('contact.subtitle.line3') }} <em>{{ t('contact.subtitle.line4') }}</em></h2>
          <p>{{ t('contact.desc') }}</p>
          <a :href="`mailto:${email}`" class="contact-mail">{{ email }}</a>
          <div class="contact-row">
            <button type="button" class="btn btn--blue" @click="copyEmail">{{ copied ? (pt ? 'Copiado' : 'Copied') : (pt ? 'Copiar e-mail' : 'Copy email') }}</button>
            <span class="sr-only" aria-live="polite">{{ copied ? (pt ? 'E-mail copiado' : 'Email copied') : '' }}</span>
            <a v-for="l in links" :key="l.href" :href="l.href" target="_blank" rel="noopener" class="contact-link">{{ l.label }} ↗</a>
          </div>
        </div>
      </section>
      <footer class="foot">© {{ new Date().getFullYear() }} Seidgy Amano · amano.solutions</footer>
    </main>
  </div>
</template>

<style lang="scss">
html.azu-root.lenis-stopped { overflow: hidden; }
html.azu-root, html.azu-root body { overflow-x: clip; background: #F5F7FA; color: #0B1430; scroll-behavior: auto; }
html.azu-root ::selection { background: #0E3A8C; color: #F5F7FA; }
html.azu-root ::-webkit-scrollbar-track { background: #F5F7FA; }
html.azu-root ::-webkit-scrollbar-thumb { background: #0E3A8C; border-radius: 0; }
</style>

<style lang="scss" scoped>
$blue: #0E3A8C;
$blue-deep: #0A2A66;
$glaze: #F5F7FA;
$grout: #D9DEE8;
$ink: #0B1430;
$gold: #E9B21A;
$muted: #3A4466;
$ease: cubic-bezier(0.16, 1, 0.3, 1);

.azu {
  font-family: 'Bricolage Grotesque', system-ui, sans-serif;
  font-optical-sizing: auto;
  --gut: clamp(20px, 4vw, 64px);
  :focus-visible { outline: 3px solid $gold; outline-offset: 3px; }
  em { font-style: normal; color: $gold; }
}
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.skip { position: absolute; left: 12px; top: -80px; z-index: 300; background: $ink; color: $glaze; padding: 10px 14px; &:focus { top: 12px; } }

/* header */
.hd {
  position: fixed; inset: 0 0 auto; z-index: 100; height: 64px; padding: 0 var(--gut);
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
  background: $glaze; border-bottom: 2px solid $grout;
  @media (max-width: 767px) { grid-template-columns: 1fr auto; }
}
.hd-logo img { height: 22px; width: auto; }
.hd-nav { display: flex; gap: 2px;
  /* hover: a patch of the hero's quiet field (5×2 tiles, white and pale grey with grey motifs)
     turns in behind the link, diagonal by diagonal; the label stays dark and fully legible */
  .nl { position: relative; isolation: isolate; display: inline-flex; align-items: center; min-height: 40px; padding: 8px 14px; font-weight: 600; font-size: 0.9375rem; color: $ink; }
  .nl-label { position: relative; }
  .nl-tiles { position: absolute; inset: 0; z-index: -1; display: grid; grid-template-columns: repeat(5, 1fr); grid-template-rows: repeat(2, 1fr); gap: 1px; pointer-events: none; }
  .nl-tiles i {
    display: block; overflow: hidden; background: #FFFFFF; box-shadow: inset 0 0 0 1px $grout; transform: scale(0) rotate(-90deg);
    transition: transform .4s $ease calc((5 - var(--d)) * 30ms);
    &.alt { background: #E6EAF1; svg path { fill: #FFFFFF; } }
    svg { display: block; width: 100%; height: 100%; path { fill: #C9D0DD; } }
  }
  .nl:hover, .nl:focus-visible {
    .nl-tiles i { transform: none; transition-delay: calc(var(--d) * 40ms); }
  }
  @media (prefers-reduced-motion: reduce) {
    .nl-tiles i { transition: none; transform: scale(0); }
    .nl:hover .nl-tiles i, .nl:focus-visible .nl-tiles i { transform: none; }
  }
  @media (max-width: 767px) { display: none; }
}
.hd-end { justify-self: end; display: flex; gap: 8px; align-items: center; }
.hd-lang { min-width: 44px; height: 40px; display: grid; place-items: center; font-weight: 700; border: 2px solid $grout; transition: border-color .2s; &:hover { border-color: $blue; } }
.hd-cta { height: 40px; padding: 0 16px; display: inline-flex; align-items: center; background: $blue; color: $glaze; font-weight: 700; transition: background .2s; &:hover { background: $blue-deep; } }

.btn { min-height: 44px; padding: 0 20px; display: inline-flex; align-items: center; gap: 8px; font-weight: 700; font-size: 0.9375rem; border-radius: 999px; transition: background .25s, color .25s, transform .25s $ease;
  &:active { transform: scale(.97); }
  svg { transition: transform .6s $ease; }
  &:hover svg { transform: rotate(180deg); }
  &--blue { background: $blue; color: $glaze; &:hover { background: $ink; } }
  &--light { background: $glaze; color: $blue; &:hover { background: $gold; color: $ink; } }
}

/* HERO */
main { padding-top: 64px; }
.hero { position: relative; }
.hero-stage { position: relative; width: 100%; contain: layout paint; overflow: hidden; background: $grout; }
.hero-field { position: relative; height: calc(100svh - 64px); min-height: 520px; }
.hero-canvas { position: absolute; inset: 0; }
.scroll-cue {
  position: absolute; z-index: 2; left: 0; right: 0; bottom: clamp(20px, 4vh, 40px); margin-inline: auto; width: max-content;
  cursor: pointer;
}
.cue-in {
  display: flex; align-items: center; gap: 14px; min-height: 48px; padding: 8px 20px 8px 10px;
  background: $glaze; border: 2px solid $grout; border-radius: 999px;
  font-weight: 700; font-size: 0.9375rem; color: $blue;
  box-shadow: 0 18px 40px -24px rgba(11, 20, 48, .55);
  transition: border-color .25s, background .25s;
  animation: cue-enter 1s $ease 1.1s both;
}
.scroll-cue:hover .cue-in { border-color: $blue; }
.cue-track {
  position: relative; display: grid; grid-template-rows: repeat(3, 10px); gap: 2px; width: 10px;
  padding: 3px; box-sizing: content-box; background: $grout; border-radius: 999px;
}
.cue-slot { width: 10px; height: 10px; background: $glaze; border-radius: 2px; }
.cue-tile {
  position: absolute; left: 3px; top: 3px; width: 10px; height: 10px;
  path { fill: $blue; }
  animation: cue-drop 1.8s cubic-bezier(.65, 0, .35, 1) infinite;
}
@keyframes cue-enter { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
@keyframes cue-drop {
  0% { transform: translateY(0) rotate(0); opacity: 0; }
  12% { opacity: 1; }
  33% { transform: translateY(12px) rotate(90deg); }
  66% { transform: translateY(24px) rotate(180deg); opacity: 1; }
  88%, 100% { transform: translateY(24px) rotate(180deg); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .cue-in { animation: none; }
  .cue-tile { animation: none; transform: translateY(12px); }
}

.hero-reveal {
  position: relative; z-index: 3;
  background: hsla(219, 82%, 30%, 0.98); color: $glaze;
  display: grid; grid-template-columns: 7fr 5fr; gap: clamp(24px, 4vw, 72px); align-items: end;
  padding: clamp(40px, 8vh, 96px) var(--gut);
  @media (max-width: 900px) { grid-template-columns: 1fr; align-content: end; }
}
:global(html.azu-motion .hero-reveal) { position: absolute; inset: 0; clip-path: inset(50% 50% 50% 50%); }
.reveal-statement {
  font-size: clamp(2.75rem, 7.4vw, 8.5rem); font-weight: 800; line-height: .94; letter-spacing: -0.025em;
  font-variation-settings: 'wdth' 78; text-wrap: balance;
}
.reveal-side { display: flex; flex-direction: column; gap: 22px; align-items: flex-start;
  p { font-size: clamp(1.0625rem, 1.3vw, 1.25rem); line-height: 1.5; color: #DCE4F5; max-width: 44ch; }
}

/* RIBBON */
.ribbon { background: $gold; color: $ink; overflow: hidden; border-block: 2px solid $ink; padding: 18px 0; }
.ribbon-track { display: flex; width: max-content; }
.ribbon-item {
  display: inline-flex; align-items: center; gap: clamp(20px, 3vw, 48px); padding-right: clamp(20px, 3vw, 48px);
  font-size: clamp(2.5rem, 7vw, 7rem); font-weight: 800; letter-spacing: -0.025em; line-height: 1; font-variation-settings: 'wdth' 80;
}
.ribbon-mark { width: .7em; height: .7em; path { fill: $blue; } }

/* WORKS */
.works { padding: clamp(96px, 14vh, 180px) var(--gut) 96px; }
.sec-title { font-size: clamp(3rem, 9vw, 10rem); font-weight: 800; line-height: .94; letter-spacing: -0.025em; color: $blue; font-variation-settings: 'wdth' 76; max-width: 11ch; }
.work {
  margin-top: clamp(96px, 16vh, 200px);
  display: grid; grid-template-columns: 8fr 4fr; gap: clamp(24px, 4vw, 64px); align-items: center;
  &--flip { grid-template-columns: 4fr 8fr; .work-wall { order: 2; } }
  @media (max-width: 900px) { grid-template-columns: 1fr; &--flip { grid-template-columns: 1fr; .work-wall { order: 0; } } }
}
.work-wall { position: relative; }
.work-tiles { width: 100%; }
.work-window {
  position: absolute; inset: 16.66% 12.5%;
  background: $ink; overflow: hidden; box-shadow: 0 30px 60px -30px rgba(11,20,48,.6);
  img { width: 100%; height: 100%; object-fit: cover; transform-origin: 50% 50%; }
}
.covers { display: none; }
:global(html.azu-motion .covers) {
  position: absolute; inset: 0; display: grid; grid-template-columns: repeat(8, 1fr); grid-template-rows: repeat(5, 1fr);
  perspective: 800px;
}
.cover {
  background: $glaze; color: $blue; transform-origin: 50% 50%; box-shadow: inset 0 0 0 1px $grout;
  &.inv { background: $blue; color: $glaze; }
  svg { width: 100%; height: 100%; display: block; path { fill: currentColor; } }
}
.work-client { font-weight: 800; font-size: 1rem; text-transform: uppercase; letter-spacing: 0.04em; color: $blue; span { color: $muted; font-weight: 600; text-transform: none; letter-spacing: 0; } }
.work-title { margin-top: 12px; font-size: clamp(1.75rem, 2.8vw, 2.75rem); font-weight: 750; line-height: 1; letter-spacing: -0.025em; text-wrap: balance; }
.work-desc { margin-top: 16px; font-size: 1.0625rem; line-height: 1.55; color: $muted; max-width: 44ch; }
.work-kpi { margin-top: 24px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; color: $blue; font-variation-settings: 'wdth' 75;
  s { font-size: clamp(1.75rem, 3vw, 2.75rem); font-weight: 700; color: #9AA3BD; text-decoration-thickness: 3px; }
  .kpi-num { font-size: clamp(3.5rem, 7vw, 7rem); font-weight: 800; line-height: .94; letter-spacing: -0.025em; font-variant-numeric: tabular-nums; }
  small { width: 100%; font-size: 0.9375rem; font-weight: 600; letter-spacing: 0; color: $muted; font-variation-settings: 'wdth' 100; }
}
.work-tags { margin-top: 18px; display: flex; flex-wrap: wrap; gap: 6px; li { padding: 5px 12px; border-radius: 999px; background: #E6EBF4; font-size: 0.875rem; font-weight: 600; color: $blue; } }
.work-ask { display: inline-block; margin-top: 18px; font-weight: 700; color: $blue; text-decoration: underline; text-decoration-color: $gold; text-decoration-thickness: 3px; text-underline-offset: 5px; transition: color .2s; &:hover { color: $ink; } }

.clients { margin-top: clamp(96px, 14vh, 160px); padding-top: 28px; border-top: 2px solid $grout; display: grid; grid-template-columns: 1fr 3fr; gap: 24px; align-items: center;
  p { font-weight: 800; text-transform: uppercase; font-size: 0.9375rem; color: $blue; }
  ul { display: flex; flex-wrap: wrap; gap: 28px 48px; align-items: center; }
  img { height: 26px; width: auto; filter: grayscale(1); opacity: .7; transition: opacity .3s, filter .3s; &:hover { opacity: 1; filter: none; } }
  @media (max-width: 767px) { grid-template-columns: 1fr; }
}

/* SYSTEM */
.system { background: $blue; color: $glaze; padding: clamp(96px, 14vh, 180px) var(--gut); }
.system-head { display: grid; grid-template-columns: 7fr 5fr; gap: 48px; align-items: end;
  h2 { font-size: clamp(2.75rem, 7.6vw, 8.5rem); font-weight: 800; line-height: .94; letter-spacing: -0.025em; font-variation-settings: 'wdth' 76; }
  p { font-size: 1.1875rem; line-height: 1.55; color: #DCE4F5; max-width: 42ch; }
  @media (max-width: 900px) { grid-template-columns: 1fr; }
}
.mods { margin-top: 72px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; background: rgba(245,247,250,.25); border: 2px solid rgba(245,247,250,.25);
  @media (max-width: 900px) { grid-template-columns: repeat(2, 1fr); }
}
.mod { position: relative; aspect-ratio: 1; background: $blue; padding: clamp(16px, 2vw, 28px); display: flex; flex-direction: column; justify-content: space-between; overflow: hidden;
  dd, dt { position: relative; z-index: 1; }
  dd { font-size: clamp(2.25rem, 5.4vw, 5.5rem); font-weight: 800; line-height: .94; letter-spacing: -0.025em; font-variation-settings: 'wdth' 75; overflow-wrap: anywhere; }
  dt { font-size: 1rem; line-height: 1.35; color: #DCE4F5; strong { display: block; font-size: 0.8125rem; letter-spacing: 0.06em; color: $gold; } }
}
.mod-grid { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(4, 1fr); opacity: .16; }
.mod-tile { svg { width: 100%; height: 100%; display: block; path { fill: $glaze; } } &.on svg path { fill: $gold; } }
.system-sub { margin-top: clamp(96px, 14vh, 160px); font-size: clamp(2.25rem, 5.4vw, 5.5rem); font-weight: 800; line-height: .94; letter-spacing: -0.025em; font-variation-settings: 'wdth' 80; }
.plays { margin-top: 56px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 48px; @media (max-width: 900px) { grid-template-columns: 1fr; } }
.play {
  .play-mark { width: clamp(88px, 9vw, 140px); height: clamp(88px, 9vw, 140px); background: $glaze; margin-bottom: 28px; path { fill: $blue; } }
  &:nth-child(2) .play-mark { background: $gold; path { fill: $ink; } }
  h3 { font-size: 1.75rem; font-weight: 750; letter-spacing: -0.025em; margin-bottom: 10px; }
  p { font-size: 1.0625rem; line-height: 1.55; color: #DCE4F5; max-width: 40ch; }
}

/* ABOUT */
.about { padding: clamp(96px, 14vh, 180px) var(--gut);
  h2 { font-size: clamp(2.75rem, 7.4vw, 8rem); font-weight: 800; line-height: .94; letter-spacing: -0.025em; color: $blue; font-variation-settings: 'wdth' 76; max-width: 14ch; }
}
.about-intro { margin: 48px 0 0 auto; max-width: 30ch; font-size: clamp(1.75rem, 3.2vw, 3.25rem); font-weight: 650; line-height: 1.12; letter-spacing: -0.025em; color: $ink; }
.about-steps { margin-top: 96px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; background: $grout; border: 2px solid $grout;
  li { background: $glaze; padding: 32px 28px 36px; }
  svg { width: 56px; height: 56px; margin-bottom: 20px; path { fill: $blue; } }
  h3 { font-size: 1.5rem; font-weight: 750; letter-spacing: -0.02em; color: $blue; margin-bottom: 10px; }
  p { font-size: 1.0625rem; line-height: 1.55; color: $muted; }
  @media (max-width: 900px) { grid-template-columns: 1fr; }
}

/* CONTACT */
.contact { position: relative; contain: layout paint; min-height: 100svh; display: grid; place-items: center; padding: 96px var(--gut); overflow: hidden; background: $grout; }
.contact-canvas { position: absolute; inset: 0; }
.contact-block {
  position: relative; z-index: 1; width: min(100%, 1040px);
  background: $glaze; padding: clamp(28px, 4vw, 64px); display: flex; flex-direction: column; gap: 18px;
  box-shadow: 0 40px 80px -40px rgba(11,20,48,.55);
  h2 { font-size: clamp(2.25rem, 5.6vw, 5.75rem); font-weight: 800; line-height: .94; letter-spacing: -0.025em; color: $ink; font-variation-settings: 'wdth' 78; text-wrap: balance; em { color: $blue; } }
  p { font-size: 1.125rem; line-height: 1.5; color: $muted; max-width: 56ch; }
}
.contact-mail { font-size: clamp(1.5rem, 3.6vw, 3.5rem); font-weight: 800; letter-spacing: -0.025em; color: $blue; overflow-wrap: anywhere; text-decoration: underline; text-decoration-color: $gold; text-decoration-thickness: 5px; text-underline-offset: 8px; transition: color .2s; &:hover { color: $ink; } }
.contact-row { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
.contact-link { font-weight: 700; transition: color .2s; &:hover { color: $blue; } }
.foot { padding: 28px var(--gut); font-size: 0.875rem; color: $muted; }
</style>
