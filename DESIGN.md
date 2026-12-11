# Design — Azulejos: painel cinético

The portfolio is one wall of glazed tiles. Every section is the same module system recomposed: the name is set in tiles, the cases open windows in the wall, the numbers are laid module by module. The metaphor carries the positioning: one person who builds the whole system, piece by piece.

Mode: **Experience** (portfolio). The work leads; chrome stays quiet.

## Colour

| Token | Value | Use |
|---|---|---|
| blue | `#0E3A8C` | Glaze blue. Letters, primary buttons, the system section, headings |
| blue-deep | `#0A2A66` | Hover on blue |
| blue-hi | `#1B4CA6` | Lit letter tiles in the canvas |
| glaze | `#F5F7FA` | Page ground, light tiles |
| grout | `#D9DEE8` | Grout lines, borders, hero ground |
| ink | `#0B1430` | Body text on glaze |
| muted | `#3A4466` | Secondary text (passes AA on glaze) |
| gold | `#E9B21A` | Accent only: the ribbon, emphasis words, focus ring, underline |

Text on blue uses `#DCE4F5` for body copy. Gold is never body text on glaze.

## Type

Bricolage Grotesque (variable: `opsz`, `wdth` 75–100, `wght` 300–800), loaded in `nuxt.config.ts`.

- Display: 800, `wdth` 76–80, line-height .94 (the floor for any text), tracking −0.025em (the floor: never tighter, or the heavy condensed letters touch). Clamp from ~2.75rem to 8.5–10rem.
- Titles: 750, tracking −0.025em.
- Body: 400, 1.0625–1.1875rem, line-height 1.5–1.55, measure 40–56ch.
- Numbers: `tabular-nums` so count-ups don't jitter.

## Tile system

Four motifs, all 100×100 paths, rotated in quarter turns: quarter disc, triangle, half disc with a bar, half block with a dot. Defined in `TileCanvas.vue` (Path2D) and in `pages/index.vue` (`MOTIFS`, SVG). Keep the two sets identical.

- `TileCanvas.vue`: Canvas 2D field. Draws the name from a 5×7 bitmap font, with rounded corners where a letter edge turns. Props `lines`, `mix` (0 = full-contrast pattern, 1 = quiet field with blue letters), `tile`, `intro`, `seed`. Exposes `recompose()`.
- `TilePanel.vue`: deterministic DOM tile grid (seeded PRNG) for the case walls.

Grout is always 2px at the system level: borders, grid gaps, header rule.

## Motion

GSAP + ScrollTrigger + SplitText, with Lenis smooth scroll driven by the GSAP ticker. Default ease is `expo.out`, or `cubic-bezier(0.16, 1, 0.3, 1)` in CSS.

1. **Intro.** Tiles scale in as a wave from the left third (900ms easeOutQuart). A pointer moving into a new cell sends a local ripple. A click on the panel sends a shockwave that re-deals the field.
   - **Ambient drift.** Before the first scroll (`ambient` while `mix` is about 1), one random field tile every 320ms eases a quarter turn either way, at a slow lerp of 0.045. Letter tiles never drift. Drift is off under reduced motion.
   - **Scroll cue.** A glaze pill at the bottom of the hero holds a three-slot grout track. A quarter-disc tile drops through the slots and turns 90° per slot, on a 1.8s loop. The pill enters 1.1s after load, fades out with the intro, and on click nudges the page past the trigger to play it. With reduced motion the tile rests in the middle slot.
2. **Hero intro (played, not scrubbed).** The first scroll past 2px plays one ~2.8s timeline while Lenis is stopped, so the page holds still. In order: the cue fades, the name dissolves into the full pattern (0–0.95s), one blue tile pops at the centre (0.8s), the tile opens to full screen (1.12–2.07s), the statement rises line by line (1.72s), and the bio and CTA follow (2.0s). Scroll unlocks at 2.1s. The hero stays pinned for another 70% of the viewport so the statement can be read. Scrolling back to the top reverses the timeline at 1.8× speed. A reload mid-page shows the end state without locking. Entrances use `fromTo` with explicit end values, because the timeline is invalidated before each play to re-measure the tile.
3. **Cases.** 8×5 cover tiles flip away in a grid stagger as the case scrolls in (scrubbed). The image settles from 1.25 scale. The KPI counts from its real "before" value (Pelando 1.3 → 4.7★, BB 0 → 60M+).
4. **Stats.** A 4×4 tile grid is laid in random order, then the figure lands.
5. **About.** The intro paragraph darkens word by word with scroll.
6. **Contact.** The glaze block opens from its centre over a live tile field.

7. **Menu hover (desktop).** Behind each link, a 5×2 patch of the hero's quiet field (white and light-grey tiles, grey motifs, grout lines) scales and turns in from a quarter (−90°), diagonal by diagonal, 40ms apart. The label stays ink, so legibility never changes. On leave the tiles turn out in reverse. `:focus-visible` gets the same treatment. With reduced motion the tiles appear without turning.

Brand assets: the `amano.` wordmark in glaze blue with a gold dot (`logo.svg`), and on blue in glaze with a gold dot (`logo-ng.svg`). The favicon (`favicon.svg`/`.ico`, `apple-touch-icon.png`) is a blue tile with the glaze quarter disc and the gold dot. `og-share.jpg` is 1200×630: the full-contrast tile field with a blue block carrying the logo and the statement in Bricolage. `theme-color` is `#0E3A8C`.

Rules:
- All scroll motion lives inside `gsap.matchMedia('(prefers-reduced-motion: no-preference)')`, which also adds `html.azu-motion`. Hidden starting states are scoped to that class, so without JS or with reduced motion every piece of content renders in its final state, with no pin and no Lenis.
- The canvas pauses its RAF loop when it is off-screen or idle, and ignores touch pointer moves.
- Scoped `:global()` selectors must wrap the whole selector, as in `:global(html.azu-motion .x)`. The form `:global(html.x) .y` compiles to `html.x` alone and styles the root element.
- Canvas size comes from the host element's client box, never from the canvas, so the bitmap can't feed back into layout.

## Layout

The header is fixed at 64px. The gutter is `clamp(20px, 4vw, 64px)`. Case rows alternate 8/4 and 4/8 and stack under 900px. `html.azu-root` sets `overflow-x: clip` (not `hidden`) so sticky and pinned elements keep working.

## Accessibility

- A skip link leads to the work.
- The real `<h1>` is visually hidden, because the visible name is drawn on the canvas (`aria-hidden`).
- Focus ring: 3px gold, offset 3px.
- Copying the email is announced through `aria-live`.
- Targets are at least 44px.
- `html lang` follows the locale.
