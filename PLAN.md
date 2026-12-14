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
- Desktop (`lg+`): headline on the left, lead and "Read more" on the right. Mobile: stacked.

### Code

- No code panels. The full code lives in the docs guides that each section links to.
- Each demo gets one **signature line** that updates live, e.g. `data.slice(2.40, 4.40)`.
- Exception: when the code _is_ the animation (Lazy loading's 4 lines), it counts as the visual.

### Section shell

- A section is at least one screen tall (`100svh` minus the nav) and centers its content vertically.
- Padding is small; the screen height already separates sections. The `Divider`s are gone.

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
- **Principles instead of pillar cards:** "Easy to use. Fast to run.", "Built for research velocity", "PyTorch-native" (with the PyTorch logo). No boxes and no body text. Each links to the section that shows it: Lazy loading, Samplers, Multi-dataset.
- **Desktop:** one row under the stream, split by thin vertical rules; an arrow appears on hover. **Tablet:** same row, icon above the title. **Mobile:** a stacked list with arrows.
- **Measured fit:** 1280×720: 93px spare. 1440×900: 273px. 768×1024: 274px. 390×664: 68px. 360×640: 9px.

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

## Open questions

1. Merge Slice and Lazy loading into one screen? Same recording, one story ("slice it, and only that slice is read"). 8 screens instead of 9.
2. Papers: swipe rail of all 12, or top 3 plus a link? Nothing lists all 12 yet, so the rail is the safer choice.
3. Brainsets: counts per modality instead of every brainset id?

## How we check the fit

A headless Chrome script measures each section's height against the screen (minus the 56px nav) and screenshots it, at the sizes above. It scrolls through the page first, so the lazily rendered demos mount before it measures.

## Log

- Section shell done: `min-h-[calc(100svh-3.5rem)]`, content centered, `py-6 sm:py-8`, headline `text-[1.75rem] sm:text-4xl` (was up to `text-5xl`), two-column header on `lg+`. `Divider`s removed.
- Slice done, as the prototype. The approach works: it fits at every size we check.
- Intro done. The pillars became our core principles, as a boxless strip that links to the sections showing each one.
- Snapping stays `proximity` until every section fits.
