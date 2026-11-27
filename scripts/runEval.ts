import fs from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import sharp from "sharp";
import { extractPlot, detectParcels } from "../src/lib/ai/extractPlot";
import type { RawExtractionT } from "../src/lib/ai/rawExtraction";

interface ExpectedCase {
  file: string;
  name: string;
  sourceType?: string;
  subjectParcel?: string;
  expectedParcels?: string[];
  note?: string;
  must_not?: string[];
  expected: {
    shape: string | null;
    length_unit: string | null;
    sides: Record<string, number | null>;
    area: { value: number | null; unit: string | null };
    facing: string | null;
    zone: string | null;
    plot_number: string | null;
    survey_number: string | null;
    north_direction_deg: number | null;
    roads: { side: string; width: number | null; unit?: string | null }[];
    adjacent?: Record<string, string | null>;
  };
}

const root = process.cwd();
loadEnvConfig(root);
const samplesDir = path.join(root, "eval", "samples");
const answers = JSON.parse(
  fs.readFileSync(path.join(root, "eval", "expected_answers.json"), "utf8")
) as ExpectedCase[];
const only = process.argv[2]; // optional, e.g. "sketch5"

type Row = { field: string; expected: string; got: string; ok: boolean };
const show = (v: unknown) => (v === null || v === undefined ? "null" : String(v));
const normalizeSurveyStr = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  // Strip "Sy. No. ", "Sy No. ", "Survey No. " prefixes the AI sometimes prepends
  return String(v)
    .replace(/^(Sy\.?\s*No\.?\s*|Survey\s+No\.?\s*)/i, "")
    .trim();
};
const eq = (a: unknown, b: unknown) => {
  if ((a ?? null) === (b ?? null)) return true;
  if (typeof a === "string" && typeof b === "string") {
    if (a.trim().toLowerCase() === b.trim().toLowerCase()) return true;
  }
  return false;
};
const eqSurvey = (a: unknown, b: unknown) => eq(normalizeSurveyStr(a), normalizeSurveyStr(b));

function compare(exp: ExpectedCase["expected"], raw: RawExtractionT): Row[] {
  const rows: Row[] = [];
  const add = (field: string, e: unknown, g: unknown) =>
    rows.push({ field, expected: show(e), got: show(g), ok: eq(e, g) });

  add("shape", exp.shape, raw.shape);
  add("length_unit", exp.length_unit, raw.length_unit);
  for (const s of ["north", "south", "east", "west"] as const) {
    add(`side.${s}`, exp.sides[s], raw.sides?.[s]?.value);
  }
  add("area.value", exp.area.value, raw.area?.value);
  add("area.unit", exp.area.unit, raw.area?.unit);
  add("facing", exp.facing, raw.facing?.value);
  add("zone", exp.zone, raw.zone?.value);
  add("plot_number", exp.plot_number, raw.plot_number?.value);
  rows.push({
    field: "survey_number",
    expected: show(exp.survey_number),
    got: show(raw.survey_number?.value),
    ok: eqSurvey(exp.survey_number, raw.survey_number?.value),
  });
  add("north_deg", exp.north_direction_deg, raw.north_direction_deg?.value);

  const gotRoads = raw.roads ?? [];
  for (const r of exp.roads) {
    const unknownSide = String(r.side).startsWith("unknown");
    // if the true side is unknowable, only check that the width was read
    const m = unknownSide ? gotRoads[0] : gotRoads.find((g) => g.side === r.side);
    add(unknownSide ? "road.width (side unknowable)" : `road.${r.side}.width`, r.width, m?.width);
  }
  if (gotRoads.length !== exp.roads.length) {
    rows.push({
      field: "road.count",
      expected: String(exp.roads.length),
      got: String(gotRoads.length),
      ok: false,
    });
  }
  for (const s of ["north", "south", "east", "west"] as const) {
    add(`adjacent.${s}`, exp.adjacent?.[s], raw.adjacent?.[s]);
  }
  return rows;
}

async function main() {
  const list = answers.filter((a) => !only || a.file.includes(only));
  let totalOk = 0;
  let total = 0;
  let nullExpected = 0;
  let nullPreserved = 0;
  let totalFlagged = 0;
  let casesRun = 0;

  const fieldStats = new Map<string, { ok: number; total: number }>();
  const summaryRows: { file: string; name: string; sourceType: string; ok: number; total: number; flaggedCount: number }[] = [];
  const results: { file: string; subjectParcel?: string; rows: Row[]; raw: RawExtractionT; model: string; promptVersion: string; detectedParcels?: string[] }[] = [];

  for (const a of list) {
    const label = a.subjectParcel ? `${a.file} [${a.subjectParcel}]` : a.file;
    console.log(`\n=== ${label} - ${a.name} ===`);
    const buf = await sharp(path.join(samplesDir, a.file))
      .resize({ width: 1500, withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
    try {
      const sourceType: string = a.sourceType ?? "rough_sketch";
      let detectedList: string[] | undefined;
      if (a.expectedParcels?.length) {
        const det = await detectParcels(buf.toString("base64"), "image/jpeg");
        detectedList = det.parcels.map((p) => p.label);
        const missing = a.expectedParcels.filter((p) => !detectedList!.includes(p));
        console.log(`  detectParcels: [${detectedList.join(", ")}]${missing.length ? ` (MISSING: ${missing.join(", ")})` : " (ALL FOUND)"}`);
        await new Promise((r) => setTimeout(r, 8000));
      }

      const res = await extractPlot(buf.toString("base64"), "image/jpeg", sourceType, a.subjectParcel);
      const rows = compare(a.expected, res.raw);
      const flagged = res.raw.requires_review ?? [];
      // sketch 5 rule: assumed directions are acceptable if every side is flagged
      if (a.file.includes("sketch5")) {
        const allFlagged = ["north", "east", "west", "south"].every((s) => flagged.includes(`sides.${s}`));
        for (const r of rows) {
          if (r.field.startsWith("side.") && allFlagged) r.ok = true;
        }
      }
      const bad = rows.filter((r) => !r.ok);
      for (const r of bad) {
        console.log(`  WRONG  ${r.field}: expected ${r.expected} | got ${r.got}`);
      }
      const ok = rows.length - bad.length;
      console.log(`  ${ok}/${rows.length} fields correct`);
      console.log(`  flagged requires_review (${flagged.length}): [${flagged.join(", ")}]`);
      if (a.note) console.log(`  NOTE: ${a.note}`);
      if (a.must_not) console.log(`  CHECK BY EYE (must not): ${a.must_not.join(" / ")}`);

      casesRun += 1;
      totalOk += ok;
      total += rows.length;
      totalFlagged += flagged.length;

      for (const r of rows) {
        const st = fieldStats.get(r.field) ?? { ok: 0, total: 0 };
        st.total += 1;
        if (r.ok) st.ok += 1;
        fieldStats.set(r.field, st);
        if (r.expected === "null") {
          nullExpected += 1;
          if (r.got === "null") nullPreserved += 1;
        }
      }

      summaryRows.push({ file: label, name: a.name, sourceType, ok, total: rows.length, flaggedCount: flagged.length });
      results.push({
        file: a.file,
        subjectParcel: a.subjectParcel,
        rows,
        raw: res.raw,
        model: res.model,
        promptVersion: res.promptVersion,
        detectedParcels: detectedList,
      });
    } catch (err) {
      console.log("  FAILED:", (err as Error).message);
      summaryRows.push({ file: label, name: a.name, sourceType: a.sourceType ?? "rough_sketch", ok: 0, total: 0, flaggedCount: 0 });
    }
    await new Promise((r) => setTimeout(r, 8000));
  }

  const overallPct = total ? Math.round((100 * totalOk) / total) : 0;
  const safetyPct = nullExpected ? Math.round((100 * nullPreserved) / nullExpected) : 100;
  const avgFlagged = casesRun ? (totalFlagged / casesRun).toFixed(1) : "0";

  console.log("\n================ SUMMARY ================");
  for (const s of summaryRows) {
    console.log(`${s.file.padEnd(44)} ${s.total ? `${s.ok}/${s.total}` : "FAILED"}`);
  }
  console.log(`\nOverall exact-match: ${totalOk}/${total} fields (${overallPct}%)`);
  console.log(`Non-fabrication (kept null when missing): ${nullPreserved}/${nullExpected} (${safetyPct}%)`);
  console.log(`Avg fields flagged requires_review per plot: ${avgFlagged}`);

  const outDir = path.join(root, "eval", "results");
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  fs.writeFileSync(path.join(outDir, `run-${stamp}.json`), JSON.stringify(results, null, 2));

  const md = [
    `# SellMyPlot AI Evaluation Summary (${stamp})`,
    "",
    `- **Cases evaluated:** ${casesRun}`,
    `- **Overall field exact-match accuracy:** ${totalOk}/${total} (${overallPct}%)`,
    `- **Non-fabrication score (null kept when missing):** ${nullPreserved}/${nullExpected} (${safetyPct}%)`,
    `- **Average \`requires_review\` flags per plot:** ${avgFlagged}`,
    "",
    "## Per-case results",
    "| Sample | Source Type | Score | Accuracy | Flagged |",
    "| --- | --- | --- | --- | --- |",
    ...summaryRows.map((s) => {
      const pct = s.total ? `${Math.round((100 * s.ok) / s.total)}%` : "FAILED";
      return `| ${s.file} | ${s.sourceType} | ${s.ok}/${s.total} | ${pct} | ${s.flaggedCount} |`;
    }),
    "",
    "## Per-field accuracy",
    "| Field | Correct | Total | Accuracy |",
    "| --- | --- | --- | --- |",
    ...[...fieldStats.entries()].map(([field, st]) => {
      const pct = Math.round((100 * st.ok) / st.total);
      return `| ${field} | ${st.ok} | ${st.total} | ${pct}% |`;
    }),
    "",
  ].join("\n");
  fs.writeFileSync(path.join(outDir, "latest-summary.md"), md);
  console.log(`Saved full results to eval/results/run-${stamp}.json and eval/results/latest-summary.md`);
}
main();
