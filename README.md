# BhuRekha AI

BhuRekha AI turns plot measurements into consistent listing diagrams. AI can help read a sketch, a person reviews and approves the extracted values, and the app's geometry and SVG renderer draw the final diagram from that approved data.

Live app: [bhurekha-ai.vercel.app](https://bhurekha-ai.vercel.app)

## What the app includes

- Manual entry and editable plot diagrams for triangles and four-sided plots.
- Rough sketch, sale deed, and survey image extraction through Gemini, including parcel detection for survey sketches.
- Confidence and validation review before approval.
- Deterministic SVG and PNG downloads, saved plots, version history, and correction logging.
- Thumbnail and detailed diagram views.
- Automatic area calculation from the modeled boundary, road frontage measurement, and corner-plot detection from adjoining marked road sides. Representative geometry is identified as an estimate.
- Technical-sheet diagrams with CAD-inspired linework, dimensioning, road hatching, and high-resolution exports.
- Editable DXF exports with CAD layers, dimension arrows, road hatching, title block, corner coordinate schedule, and scale bar. DXFs use local feet coordinates and disclose when geometry is representative or not georeferenced.
- Optional interactive 3D terrain views from elevation grids, with orbit, zoom, and preset viewpoints. The create page includes clearly labeled synthetic demo terrain; it is illustrative and not survey data. Plots without terrain data remain in 2D.
- **GPS Boundary Survey** for browser-based corner capture, distance and bearing calculations, and optional handoff to Plot Studio.
- **Local Boundary Detection** using WebGPU where supported, with a CPU fallback.
- **Sensor & Telemetry Testing** for Wokwi ESP32, ArduPilot MAVLink, and NMEA 0183 streams. Recent readings are stored by simulator session in Supabase.
- A **Contact Us** form that sends support requests to the project inbox.

Uploads accepted by the app are JPG, PNG, and WebP images up to 8 MB. PDF uploads are not supported in the current UI.

## Run locally on Windows

1. Install Node.js 20 or later and Git.
2. Create `.env.local` in the project root with the variables below.
3. Install dependencies and start the development server:

```powershell
npm.cmd install
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000) for the local development server.

### Environment variables

```text
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=current-flash-model-id
GEMINI_FALLBACK_MODEL=optional-fallback-model-id
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
RESEND_API_KEY=your-resend-api-key
# Optional for testing; set a verified sender for general production use
CONTACT_FROM_EMAIL="BhuRekha AI <support@your-verified-domain>"
```

Keep `.env.local` private. The app uses Supabase Auth cookie sessions and row-level security so each account sees only its own plots.

### Contact form email setup

The Contact Us page sends submissions through Resend to the project support inbox. Set `RESEND_API_KEY` in the production environment. Without `CONTACT_FROM_EMAIL`, the form uses Resend's test sender, which can deliver only to the Resend account owner's address. For general production use, verify a sender domain with Resend and set `CONTACT_FROM_EMAIL`. The form reports success only after Resend accepts the message; it does not save contact submissions in the app database.

### Supabase account setup (Phase 10)

1. In Supabase SQL Editor, run `supabase/migrations/202611270001_user_plot_ownership.sql`.
2. In Authentication > URL Configuration, set the Site URL to the app origin and add `<origin>/auth/callback` to Redirect URLs for local and deployed environments.
3. Choose whether new accounts require email confirmation. If enabled, configure email delivery in Supabase and follow the confirmation link after signup.
4. Create the project owner's account, copy its Auth user UUID from Authentication > Users, replace the placeholder in `supabase/one_time/assign_existing_plots.sql`, then run that one-time SQL so the existing Phase 9 plots belong to that account.

Until the migration and legacy-row assignment are applied, new account-backed database operations will not work. Keep the production deployment protected until the Supabase steps are complete and account isolation is verified. Do not add the service-role key back to the application; it bypasses row-level security.

### Hardware telemetry setup

For a new Supabase environment, run `supabase/migrations/202611300001_hardware_telemetry.sql` in Supabase SQL Editor before using the hardware simulators. It creates session-scoped telemetry storage and narrowly scoped database functions; the table itself stays inaccessible through the public API. No service-role key is needed by the app. Each simulator session uses a random browser ID as a bearer token, so only share that ID with devices and scripts that should write to that session. Each stream keeps at most 80 recent readings per session; records older than 30 days are removed when new readings arrive.

## Main routes

- `/` - project landing page.
- `/login` and `/signup` - email and password account access.
- `/create` - signed-in users enter, review, approve, and export their plots.
- `/plots` - view saved plots and rerender their diagrams; each account sees only its own.
- `/plots/[id]` - inspect a saved plot and its versions.
- `/hardware` - open Survey & Field Tools.
- `/hardware/gps-survey` - capture and calculate plot boundaries with browser GPS.
- `/hardware/edge-inference` - test local image-based boundary detection.
- `/hardware/simulator` - test GPS, drone, and sensor telemetry streams.
- `/contact` - send a support request to the BhuRekha AI inbox.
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
- Only upload documents you are authorized to share. For testing, use fictional or anonymized images. Verify AI-extracted measurements against the source before saving or sharing a diagram.

This is a student MVP. Saved-plot operations require sign-in. New environments must apply the Supabase account-ownership migration and assign any existing plots to the correct account before enabling private libraries.

See [DEMO_PLOTS.md](DEMO_PLOTS.md) for selected plot examples and [PHASE_9_STATUS.md](PHASE_9_STATUS.md) for the historical Phase 9 notes. The app's privacy and data-use notice is also available at `/privacy`.
