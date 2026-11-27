# Phase 9 demo plots

The project already has five deterministic examples in \`output/index.html\`. These three make a useful, varied set for showing the renderer:

| Case | What it demonstrates | Fixture | Listing thumbnail | Detailed diagram |
| --- | --- | --- | --- | --- |
| Rectangle | Basic four-side plot, known area, and south road | \`fixtures/rect.json\` | \`output/rect-thumbnail.svg\` | \`output/rect-detailed.svg\` |
| Triangle | Three-side geometry and exact triangle construction | \`fixtures/triangle.json\` | \`output/triangle-thumbnail.svg\` | \`output/triangle-detailed.svg\` |
| Corner plot | Two roads, neighbours, and an unverified zone | \`fixtures/corner.json\` | \`output/corner-thumbnail.svg\` | \`output/corner-detailed.svg\` |

To regenerate all five example sets and their gallery:

\`\`\`powershell
npm.cmd run diagrams
\`\`\`

Then open \`output/index.html\` in a browser. This page is a fixture gallery; the app's Create page remains the interactive demonstration.
