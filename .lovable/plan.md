
## What's broken (from your screenshot + report)

1. **No concepts visible** — only CQ and MCQ appear. The "concept index + concept blocks" chunk (`indexPart`) is either not generating, or rendering as an empty page. The blank white card in the screenshot is the empty index page.
2. **Page looks black, not white** — the HTML template *does* set body `#E2E8F0` and cards `#FFFFFF`. Your Android viewer is force-applying **Chrome auto-dark** to the downloaded HTML because we never declare a color scheme. That's why the same file looks dark on mobile but would look white on desktop.
3. **Heading colors gone** — same auto-dark issue is killing the red→black gradient and green/blue heading colors.
4. **No practice questions after each concept** — the current `indexPrompt` does include 1–2 worked examples per concept, but you want **2–3 standalone practice questions (with answers)** clearly separated after each concept's explanation. The prompt needs that explicit section added.
5. **No charts / graphs / diagrams** — the prompt never asks for them and the renderer has no diagram engine.

## Fix plan

### 1. `src/lib/lectureSheet.functions.ts` — generation

- **Split the index chunk into 2 parallel sub-chunks** so we don't lose all concepts when one Gemini call fails or truncates:
  - Chunk A: `# title` + কনসেপ্ট ইনডেক্স table + concepts 1–4
  - Chunk B: concepts 5–8
  - This also reduces per-call token pressure (the current single 24k-token call is the most likely reason concepts come back empty/truncated).
- **Add an explicit `### অনুশীলনী প্রশ্ন (Practice)` block** at the end of every concept: 2–3 short HSC-style problems, each followed by `**উত্তর:** …` (one-line answer). This sits AFTER the worked examples, not replacing them.
- **Add a `### চিত্র / ডায়াগ্রাম` block** that is REQUIRED when the NCTB topic uses one (e.g. ray diagrams, free-body diagrams, graphs, circuit diagrams, organic structures, biological diagrams, reaction energy profiles). The block must emit a fenced ` ```mermaid ` diagram or, when Mermaid can't express it (e.g. ray optics, organic molecules), an inline SVG inside a fenced ` ```svg ` block. Skip the section only when the chapter is purely textual.
- **Add an `<!-- PAGE -->` marker before EVERY `## কনসেপ্ট n:` header** so each concept lands on its own printable page, matching the rest of the document.
- Add a clear failure log + retry on the lite model already exists — keep, but also surface "concepts chunk failed" specifically to the user via toast.

### 2. `src/components/LectureSheetViewer.tsx` — rendering / styling

- **Stop Chrome auto-dark from inverting the sheet:**
  - Add `<meta name="color-scheme" content="light only">` and `<meta name="supported-color-schemes" content="light">` in the downloaded HTML head.
  - Set `html { color-scheme: light; }` and `body { color-scheme: light; forced-color-adjust: none; }` in the inline CSS.
  - Explicitly set `background-color: #FFFFFF` on `html, body` (currently body is `#E2E8F0`, which the auto-darkener treats as "lightish" and recolors).
- **Make the page itself pure white with black text** as you requested:
  - `body { background:#FFFFFF; color:#0F172A; }`
  - `.page { background:#FFFFFF; color:#0F172A; border:1px solid #E5E7EB; }`
  - Body paragraph color → `#111827` (near-black) instead of the handwritten `#1E293B` over gray.
- **Restore heading + highlight colors** so they survive auto-dark (auto-dark respects explicit colors when `color-scheme: light only` is set):
  - `h1`: red→black gradient `linear-gradient(135deg,#7F1D1D 0%,#0F172A 100%)` (keep current).
  - `h2`: deep emerald `#065F46` with `border-left: 4px solid #B91C1C`.
  - `h3`: indigo `#1E3A8A`.
  - `strong` / "important note" callouts: gradient red→black text.
  - Add a `> [!গুরুত্বপূর্ণ]` blockquote style → red left border, soft pink background, dark-red title.
- **Render diagrams in the downloaded HTML:**
  - Inject Mermaid via `<script type="module" src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.esm.min.mjs">` and an init call.
  - Convert ` ```mermaid ` fenced blocks into `<pre class="mermaid">…</pre>` BEFORE marked parses them (currently marked turns them into a plain code block).
  - Pass-through ` ```svg ` blocks as raw SVG (strip the fences, inject the inner SVG directly so it renders).
  - Add `.mermaid, svg.diagram { display:block; margin: 18px auto; max-width: 100%; page-break-inside: avoid; }`.

### 3. In-app preview parity (optional, small)

The in-app viewer screen only shows the "Download" card right now, so the user can't preview without downloading. Out of scope unless you want it — flag it and skip.

## Files touched

- `src/lib/lectureSheet.functions.ts` — split concept chunk, add practice + diagram sections to `indexPrompt`, page markers, parallel `Promise.allSettled` updated to 6 chunks.
- `src/components/LectureSheetViewer.tsx` — color-scheme meta + CSS, white background, restored heading colors, Mermaid script + fenced-block preprocessing, raw-SVG passthrough.

## What I will NOT touch

- `gemini.server.ts`, auth, routing, server-fn wiring — all unrelated.
- The in-app card/preview UI on the selection screen.

## Open question

Do you want the **diagram requirement to be strict** (Gemini MUST output a diagram for any visual NCTB topic, even if it has to draw a simple one) or **best-effort** (only when it's confident it can produce a correct one)? Strict gives more diagrams but occasional ugly Mermaid; best-effort gives fewer but cleaner. I'll default to **strict** unless you say otherwise.
