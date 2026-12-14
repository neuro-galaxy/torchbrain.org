# Landing page: one screen per section

Each section of the landing page should fit in one screen, on desktop and on mobile, so scrolling can snap from one section to the next. To get there, we cut content (especially code) and rearrange layouts per screen size.

This file tracks the plan and its progress. We edit it as we go.

## Status

- [x] Section shell: screen height, padding, header layout
- [x] 1. Why torch_brain (Intro)
- [x] 2. Slice (the prototype)
- [ ] 3. Lazy loading
- [ ] 4. Samplers
- [ ] 5. Multi-dataset (Pipeline)
- [ ] 6. Brainsets
- [ ] 7. Research
- [ ] 8. Join Us (+ footer)
- [ ] Switch snapping to `mandatory` on `md+`, once every section fits

## Ground rules

### Screens we design for

The hardest screens are a short laptop and a phone with its browser bars showing. If a section fits on these, it fits on most screens.

|                                  | Desktop (1280×720) | Phone (390 wide)           |
| -------------------------------- | ------------------ | -------------------------- |
| Usable height (minus the nav)    | ~664px             | ~600px (with browser bars) |
| Top and bottom padding           | ~32px each         | ~24px each                 |
| Header (eyebrow, headline, lead) | ~150px             | ~200px                     |
| Visual                           | ≤ 380px            | ≤ 340px                    |
| Code line and "Read more" link   | ~40px              | ~40px                      |

We also check 360×640, 768×1024, 1440×900 and 1920×1080.

### Header

- Headline of 8 words or fewer. Lead of one sentence, two at most.
- Stacked at every size: the headline on its own line, then the lead at full width.
- The "Read more" link ends the lead paragraph instead of taking its own line.

### Code

- No code panels. The full code lives in the docs guides that each section links to.
- Each demo gets one **signature line** that updates live, e.g. `data.slice(2.40, 4.40)`.
- Exception: when the code _is_ the animation (Lazy loading's 4 lines), it counts as the visual.

### Section shell

- A section is at least one screen tall (`100svh` minus the nav) and centers its content vertically.
- Padding is small; the screen height already separates sections. The `Divider`s are gone.

### Use the extra height

Fitting the smallest screens isn't enough: on taller ones (an iPhone 16 is 393×852), a fixed-size section leaves big empty bars above and below. So:

- The section's main visual has a _base_ size that fits the smallest screens, and grows into the spare height on taller ones, up to 2× on phones and 1.5× on desktop (`useGrowingVisual`). Thin parts, like trial bars, grow less or not at all.
- The gaps between header, visual and the rest scale with the screen height: `clamp(1.25rem, 6svh - 1rem, 3.5rem)`.
- Whatever is left after the cap stays centered.

### Snapping

- `proximity` for now, since most sections still overflow.
- `mandatory` on `md+` once every section fits at 1280×720.
- `proximity` on phones, and no snapping on very short screens (`max-height: 600px`, e.g. phones in landscape).

### Touch

- Every demo autoplays and looks complete without interaction. Controls are a bonus.
- Tap targets are at least 44px. Nothing depends on hover.

## Sections

### Hero

No change; it already fits one screen.

### 1. Why torch_brain (Intro) ✅

- **Copy:** headline "Neural data is messy. / Train efficiently on all of it." Lead is one sentence: "From one recording to thousands of hours across labs, torch_brain turns all of it into training samples, efficiently."
- **Kept:** the `SignalStream` (~7% shorter on desktop, ~33% on mobile).
- **Principles instead of pillar cards:** "Easy to use. Fast to run.", "Built for research velocity", "PyTorch-native". No boxes and no body text. Each links to the section that shows it: Lazy loading, Samplers, Multi-dataset.
- **Principles design (picked from 4 options):** a centered trio, each a glowing round icon badge with a short bold title. The PyTorch logo is drawn as a mask in the accent color, so all three badges match. **Desktop:** badge beside the title. **Tablet and mobile:** 3 across, badge above a centered title.
- **Stream:** 6 lanes (spikes, calcium, eeg, emg, behavior, trials). It grows into spare height (up to 2× on phones, 1.5× on desktop).
- **Measured fit:** fits at 1280×720, 1440×900, 768×1024, 393×852, 390×664 and 360×640.

### 2. Slice (`data`) ✅

- **Kept:** the interactive slice plot and its `.slice(a, b)` chip, about 20% shorter.
- **Cut:** both code panels, and the "timestamps are relative" note. The lead is now two short sentences; the 4 type names live in the track labels (`spikes IrregularTimeSeries`, `lfp RegularTimeSeries · 250 Hz`, ...).
- **Added:** one row under the plot with the live counts (`→ 777 spikes · 621 lfp samples · 248 hand.vel samples · 2 trials`), the hint and the buttons.
- **Mobile:** the track labels sit on the tracks (names only, no types) instead of a strip above each. Counts in a 2×2 grid, icon-only 44px buttons. No hint: there's no room left (3px spare at 360×640).
- **Measured fit:** 1280×720: 3px spare. 1440×900: 183px. 768×1024: 205px. 390×664: ~25px. 360×640: 3px.

### 3. Lazy loading

- **Keep:** the 4-line code (it drives the animation), the disk lanes and the memory panel.
- **Desktop:** code on the left, disk and memory on the right (side by side instead of stacked).
- **Mobile:** code without the `#` comments (the info line covers them), disk lanes, then memory as one line: `in memory: spikes (312,) · vel (200, 2)`.

### 4. Samplers

- **Keep:** sampler tabs, timeline, `window_length` slider, one-line blurb.
- **Cut:** the `train.py` panel. The "sampler yields" log goes from 5 rows to 2 (desktop) or 0 (mobile).
- **Signature line:** `RandomFixedWindowSampler(..., window_length=1.00)`, updating live.
- **Mobile:** tabs become a 3-way segmented control (Random / Sequential / Trial), slider goes full width.

### 5. Multi-dataset (Pipeline)

- **Keep:** the flow animation.
- **Cut:** the code panel and the 4 bullet points (the "plain PyTorch" point is already in the lead).
- **Signature line:** `NestedDataset({"perich": …, "allen": …, "klinzing": …})`.
- **Mobile:** biggest redesign. The flow stacks vertically below `lg` today (probably 700px+). Instead: datasets as a row of chips, then one horizontal row of small `transform → collate → model` boxes.

### 6. Brainsets

- **Keep:** the terminal animation (~260px), modality groups, benchmarks line.
- **Cut:** the 4 feature cards become one inline line: "Reproducible · Parallel · Runs anywhere · One CLI". Modality groups become compact tiles with name, detail and count, instead of every brainset id.
- **Desktop:** terminal on the left; modality tiles and benchmarks stacked on the right.
- **Mobile:** terminal (~200px), then tiles in a 2×2 grid.

### 7. Research

- **Keep:** the 4 stat counters.
- **Cut:** the 12-paper grid becomes one horizontal swipe rail of all 12 papers (scroll-snap, prev/next arrows on desktop).
- **Mobile:** stats in a compact 2×2 grid, then the rail with one and a bit cards visible.

### 8. Join Us

- **Keep:** everything.
- **Change:** fold the footer into this screen, so the last snap point ends cleanly.
- **Mobile:** buttons in a 2×2 grid.

## Decisions

1. Slice and Lazy loading stay separate screens: Slice is about multi-modality, Lazy loading about efficiency.
2. Papers: a swipe rail of all 12 (nothing else lists them yet).
3. Brainsets: counts per modality instead of every brainset id (may revisit once we see it).

## How we check the fit

A headless Chrome script measures each section's height against the screen (minus the 56px nav) and screenshots it, at the sizes above. It scrolls through the page first, so the lazily rendered demos mount before it measures.

## Log

- Section shell done: `min-h-[calc(100svh-3.5rem)]`, content centered, `py-6 sm:py-8`, headline `text-[1.75rem] sm:text-4xl` (was up to `text-5xl`), two-column header on `lg+`. `Divider`s removed.
- Slice done, as the prototype. The approach works: it fits at every size we check.
- Intro done. The pillars became our core principles, as a boxless strip that links to the sections showing each one.
- Sections now use the extra height on tall screens (visual grows, gaps scale). Done for Intro and Slice; every next section should do the same.
- Intro's stream has a new EMG lane (two muscles whose bursts lead the hand movement).
- Principles: tried 4 designs (numbered statements, one typographic line, a time axis tied to the stream, glowing icon badges) and picked the icon badges.
- Section headers are stacked at every size (title, then the lead at full width), with the "Read more" link inline at the end of the lead. Slice's base plot got a bit shorter to fit; it grows back on taller screens.
- The remaining 6 sections (Lazy loading, Samplers, Multi-dataset, Brainsets, Research, Join Us + footer) are being redone in parallel, one agent per section.
- Snapping stays `proximity` until every section fits.
