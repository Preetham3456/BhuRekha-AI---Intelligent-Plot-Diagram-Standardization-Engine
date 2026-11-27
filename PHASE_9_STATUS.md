# Phase 9 status

Updated 2026-11-27.

## Completed in this pass

- Replaced the starter landing page with a product overview and clear routes into plot creation and saved plots.
- Updated site metadata, focus indicators, error and not-found screens, API failure messages, and mobile wrapping on saved-plot pages.
- Added an uploaded-document privacy note. It explains that extraction sends images to Gemini, original images are not saved by the app, and approved data, the raw AI response, and corrections are saved in Supabase.
- Selected three varied demo cases: a rectangle, a triangle, and a two-road corner plot. Their existing SVG thumbnails and detailed views are listed in \`DEMO_PLOTS.md\`; the generated gallery includes five cases.
- Checked the Create screen and thumbnail at an effective browser width of about 560 CSS pixels (200% browser zoom). The page stacks the editor and preview, controls wrap, and the thumbnail labels and road remain readable without horizontal page scrolling.
- Corrected the prompt's compass mapping for north arrows pointing right (90 degrees) or left (270 degrees), added a rule that roads do not determine facing, and made the selected survey parcel the plot number when its label is visible. The prompt is now version v5 so old cached extraction results are not reused.
- Fixed both standalone AI scripts to load \`.env.local\` through \`@next/env\`.

## Evaluation results and limits

Phase 8's v3 baseline was 21 cases, 367/381 fields correct (96%), and 117/121 missing values correctly left null (97%).

The prompt v4 run measured 374/381 fields (98%) and 116/121 nulls preserved (96%). The prompt v5 run measured 366/381 fields (96%) and 116/121 nulls preserved (96%). These free-model results vary between runs. V5 correctly left facing null on the three-road sketch and filled the selected survey parcel number, but again misassigned the sides in the north-arrow-right sketch. The latest report is for v5; do not present its score as a guaranteed result for new documents.

## Remaining Phase 9 actions

- Deployed to production on Vercel: [https://sell-my-plot.vercel.app](https://sell-my-plot.vercel.app). The deployment reached `READY`; the home and create pages loaded successfully in the authenticated browser.
- Added all six application settings from `.env.local` to the Vercel production and preview environments. Their values are not recorded in this status file.
- Vercel Authentication remains enabled for non-custom-domain deployments. Access requires a Vercel account that is a member of the project team. The temporary automation bypass used for verification was removed afterward.
- Follow-up: the Supabase free project had paused, causing its hostname to stop resolving. It has been resumed. The live Supabase health endpoint now responds, and the production Saved plots page successfully loaded the existing entries.
- Updated the approval panel and save error copy to distinguish local approval from database persistence, explain that the current page holds the approved data, and point to the Supabase project URL/status. Deployed this update to protected production; deployment is `READY`.
- User confirmed the approved diagram now appears in Saved plots.
- User confirmed the deployed site opens on their phone. The earlier browser-width check also found the form and preview stack cleanly at a narrow effective width.
- Sharing with the client and collecting feedback are not required for this college entrepreneurship project.
- Write the demo script and create presentation slides only if requested; they were excluded from this pass.

All Phase 9 work requested for this project is complete. The presentation and demo script were excluded as requested. This MVP has no user accounts or per-user access controls, so keep the Vercel deployment protected.
