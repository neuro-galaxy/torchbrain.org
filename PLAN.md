# Landing page: one screen per section

Each section of the landing page should fit in one screen, on desktop and on mobile, so scrolling can snap from one section to the next. To get there, we cut content (especially code) and rearrange layouts per screen size.

This file tracks the plan and its progress. We edit it as we go.

## Status

- [x] Section shell: screen height, padding, header layout
- [x] 1. Why torch_brain (Intro)
- [x] 2. Slice (the prototype)
- [x] 3. Lazy loading
- [x] 4. Samplers
- [x] 5. Multi-dataset
- [x] 6. Brainsets
- [x] 7. Research
- [x] 8. Join Us (+ footer)
- [x] Switch snapping to `mandatory` on `md+`, once every section fits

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

### 3. Lazy loading ✅

- **Kept:** the 4-line code animation, the `session.h5` lanes with the slice window, the in-memory items. The lanes grow into spare height.
- **Cut:** the outer card and the separate "in memory" card. The read counter moved into the `session.h5` header ("read 2 of 5 fields, 2 s of 60 s").
- **Lead:** one sentence: "Data is pulled from the HDF5 file only when you access a field, and only for the window you sliced, so you can train on datasets far bigger than your memory."
- **Desktop:** code on the left (each line's comment appears above it as it runs), disk lanes and memory on the right. **Tablet:** stacked, comments inline. **Mobile:** code without comments plus the info line, lanes with labels on them, memory as one line.
- **Open:** the desktop code panel has ~50px empty at its bottom; "in memory" could move into its footer instead.

### 4. Samplers ✅

- **Kept:** tabs, blurb, `window_length` slider, timeline, epoch counter, and a 2-row "sampler yields" log on desktop. The raster grows into spare height.
- **Cut:** the `train.py` panel; the log on phones.
- **Signature line:** `RandomFixedWindowSampler(..., window_length=1.00)` / `SequentialFixedWindowSampler(...)` / `TrialSampler(..., shuffle=True)`, live, with the slider next to it.
- **Lead:** "A torch_brain dataset is indexed by `DatasetIndex(recording_id, start, end)`, so a new window length is a one-argument change, not a new preprocessing run." (cut "not by an integer" and "Samplers choose the windows at training time").
- **Mobile:** segmented control (Random / Sequential / Trial), signature line on 2 lines, full-width slider, timeline without a box.

### 5. Multi-dataset ✅

- **Focus:** the batch is the picture. No pipeline stages, no API names in the figure.
- **Title:** "Mix datasets in every batch." (was "Many labs and modalities. One DataLoader.")
- **Lead:** "Train one model across labs, species and recording types. Here, each batch holds 32 short windows drawn from all five datasets with `NestedDataset`."
- **Visual:** one batch of 32 windows from five public datasets (monkey and rat spikes, mouse calcium imaging, human iEEG, human EEG), drawn on a canvas as a pure function of time. It grows into spare height.
- **Loop (15.5 s):** the full mix rests, a sweep writes the next batch over it, then each dataset's windows light up in turn, along with its name under the figure.
- **Replaced:** the `DataLoader` diagram (chips → `transform` → `collate` → `model`) and its live `DatasetIndex` line.
- **Tablet and mobile:** 4 columns instead of 8; short phones show 4 rows (16 windows), so the lead drops the "32" there.

### 6. Brainsets ✅

- **Focus:** the `brainsets` tool (pipelines, isolated environments, parallel processing), not how many datasets we have.
- **Title:** "Reproducible preprocessing, in parallel." (was "14 public datasets, one command away.")
- **Lead:** "A brainset pipeline describes how to download a dataset and convert it to the torch_brain format. The `brainsets` CLI runs it in an isolated environment with pinned dependencies, processing sessions in parallel."
- **Kept:** the terminal running `brainsets prepare … --cores 8` (scrolls like a real one and grows into spare height), the guide link.
- **Features** (replace the modality list, counts and brainset ids): Reproducible, Parallel, Runs anywhere (the original card copy) and Your own data ("Write a pipeline in three methods (manifest, download, process) and run it with `--local`."). Desktop: a list beside the terminal. Tablet: a 2×2 grid below it. Phones: none; the terminal has the section to itself (it grows up to 3.4×, so tall phones show the whole log), and its lines don't wrap (they fade at the right edge).
- **Removed:** the "Benchmarks out of the box" line.

### 7. Research ✅

- **Stats:** one row of big gradient numbers, no tiles (4 across at every size).
- **Papers:** one endless rail of all 12 that sweeps slowly on its own (30px/s) and loops without a seam. It pauses on hover, focus, touch, wheel or the arrows and resumes 3s later; it stops off-screen, in a hidden tab, and with reduced motion. Light cards, prev/next buttons from `sm` up, a progress line for where in the loop it is. Two rows where they fit (1440×900, 768×1024, 393×852).
- **Lead:** "torch_brain was developed alongside the POYO family of models, and has since been used in ten more papers and preprints." (the topics moved to the cards' tags).

### 8. Join Us ✅

- **Kept:** everything. Now a one-screen section like the others, with the footer pinned to its bottom (the page ends there). The logo grows into spare height.
- **Mobile:** full-width Discord button, then GitHub and Docs (and Paper) in equal columns, then a full-width install command.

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
- The remaining 6 sections (Lazy loading, Samplers, Multi-dataset, Brainsets, Research, Join Us + footer) were redone in parallel, one agent per section.
- 1366×657 (a common laptop window) overflowed in Intro, Slice and Samplers: their desktop base sizes got smaller with higher growth caps, and section padding shrinks a bit on short screens.
- Every section fits at 1280×720, 1366×657, 1440×900, 1920×1080, 768×1024, 393×852, 390×664 and 360×640, with no horizontal overflow.
- Snapping is now `mandatory` on screens at least 768px wide and 640px tall, `proximity` on phones, and off below 600px tall.
- Sections are numbered in their eyebrows ("01. Why torch_brain" … "07. Built for research"), automatically in page order via a CSS counter. Join Us, the closing screen, has no number.
- Very large screens (1920×1080) leave 180–410px of empty space per section, because the visuals hit their growth caps. Possible follow-up: scale type and content width up on `2xl`.
- Multi-dataset redone: tried 6 designs (table, stream, one tick per recording, one batch, wall of recordings, code lines as labels) and picked the single batch, for its simplicity.
