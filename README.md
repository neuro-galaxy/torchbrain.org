# torchbrain.org

Made with React + TypeScript + Vite + TailwindCSS

For development:
```bash
npm install
npm run dev
```

Use `npm run format` to format the code.

## Structure

- `src/pages/Landing.tsx`: the hero, and the order of the sections below it.
- `src/sections/`: one file per section. The visuals use synthetic data from `src/lib/synth.ts`, and the sampler animation ports the window logic of `torch_brain.samplers` (`src/lib/samplers.ts`).
- `src/lib/content.ts`: links, brainsets and papers. Set `PAPER_URL` once the paper is out to show "Paper" links.
- `src/lib/sectionSnap.ts`: glides to the next section when scrolling stops near a section boundary (desktop only). Snap targets are marked with `data-snap`.

To deploy:
```bash
npm run deploy
```
This would build and push the built page onto the `gh-pages` branch, which is what is set to be hosted by GitHub pages.