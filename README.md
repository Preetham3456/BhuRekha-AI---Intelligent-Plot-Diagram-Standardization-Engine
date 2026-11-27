# SellMyPlot

SellMyPlot turns plot measurements into consistent listing diagrams. AI can help read a sketch, a person reviews and approves the extracted values, and the app's geometry and SVG renderer draw the final diagram from that approved data.

## What the app includes

- Manual entry and editable plot diagrams for triangles and four-sided plots.
- Rough sketch, sale deed, and survey image extraction through Gemini, including parcel detection for survey sketches.
- Confidence and validation review before approval.
- Deterministic SVG and PNG downloads, saved plots, version history, and correction logging.
- Thumbnail and detailed diagram views.

Uploads accepted by the app are JPG, PNG, and WebP images up to 8 MB. PDF uploads are not supported in the current UI.

## Run locally on Windows

1. Install Node.js 20 or later and Git.
2. Create `.env.local` in the project root with the variables below.
3. Install dependencies and start the development server:

```powershell
npm.cmd install
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

```text
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=current-flash-model-id
GEMINI_FALLBACK_MODEL=optional-fallback-model-id
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
```

Keep `.env.local` private. `SUPABASE_SERVICE_ROLE_KEY` is server-only and must never use a `NEXT_PUBLIC_` prefix. The Supabase database tables, storage buckets, and row-level security setup are documented in the project handoff brief.

## Main routes

- `/` - project landing page.
- `/create` - enter, review, approve, and export a plot diagram.
- `/plots` - view saved plots and rerender their diagrams.
- `/plots/[id]` - inspect a saved plot and its versions.
- `/ai-test` - temporary AI extraction inspection page for anonymized samples.

## Project commands

```powershell
npm.cmd run dev       # local development
npm.cmd run build     # production build
npm.cmd run lint      # lint source files
npm.cmd test          # run the Vitest suite
npm.cmd run diagrams  # regenerate example SVGs in output/
```

The local development server uses Webpack on Windows if Turbopack cannot create its native-package junctions in `.next`:

```powershell
node node_modules/next/dist/bin/next dev --webpack
```

## AI evaluation

The anonymized 21-case evaluation set lives in `eval/samples/` and `eval/expected_answers.json`. Run it with the configured Gemini API:

```powershell
npm.cmd exec tsx scripts/runEval.ts
```

The most recent saved report is `eval/results/latest-summary.md`. Treat its accuracy as sample-set performance, not a guarantee for new documents. Prompt changes need a fresh evaluation before claiming an improvement.

## Accuracy and review rules

- Unknown or unclear fields should stay empty and be flagged for human review.
- Zone is never inferred.
- Side lengths without enough angle or coordinate data produce representative geometry, not survey-accurate geometry.
- Do not upload real sale deeds to a free AI provider unless the document owner has been informed and the provider's data terms are acceptable. Use anonymized or synthetic examples during development.

This is a student MVP. It has no user authentication, so do not expose its database-backed routes publicly without adding and reviewing an access-control layer.

See [DEMO_PLOTS.md](DEMO_PLOTS.md) for the three selected plot examples and [PHASE_9_STATUS.md](PHASE_9_STATUS.md) for the current polish and deployment status. The app's uploaded-document notice is also available at `/privacy`.
