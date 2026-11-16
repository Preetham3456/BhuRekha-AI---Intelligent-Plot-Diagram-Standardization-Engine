import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { extractPlot } from "../src/lib/ai/extractPlot";

const root = process.cwd();
const samplesDir = path.join(root, "eval", "samples");
const answers = JSON.parse(
  fs.readFileSync(path.join(root, "eval", "expected_answers.json"), "utf8")
) as any[];
const only = process.argv[2]; // optional, e.g. "sketch5"

type Row = { field: string; expected: string; got: string; ok: boolean };
const show = (v: unknown) => (v === null || v === undefined ? "null" : String(v));
const eq = (a: unknown, b: unknown) =>
  (a ?? null) === (b ?? null) ||
  (typeof a === "string" && typeof b === "string" && a.trim().toLowerCase() === b.trim().toLowerCase());

function compare(exp: any, raw: any): Row[] {
  const rows: Row[] = [];
  const add = (field: string, e: unknown, g: unknown) =>
    rows.push({ field, expected: show(e), got: show(g), ok: eq(e, g) });

  add("shape", exp.shape, raw.shape);
  add("length_unit", exp.length_unit, raw.length_unit);
  for (const s of ["north", "south", "east", "west"]) {
    add(`side.${s}`, exp.sides[s], raw.sides?.[s]?.value);
  }
  add("area.value", exp.area.value, raw.area?.value);
  add("area.unit", exp.area.unit, raw.area?.unit);
  add("facing", exp.facing, raw.facing?.value);
  add("zone", exp.zone, raw.zone?.value);
  add("plot_number", exp.plot_number, raw.plot_number?.value);
  add("survey_number", exp.survey_number, raw.survey_number?.value);
  add("north_deg", exp.north_direction_deg, raw.north_direction_deg?.value);

  const gotRoads: any[] = raw.roads ?? [];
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
  for (const s of ["north", "south", "east", "west"]) {
    add(`adjacent.${s}`, exp.adjacent?.[s], raw.adjacent?.[s]);
  }
  return rows;
}

async function main() {
  const list = answers.filter((a) => !only || a.file.includes(only));
  let totalOk = 0;
  let total = 0;
  const summary: string[] = [];
  const results: any[] = [];

  for (const a of list) {
    console.log(`\n=== ${a.file} - ${a.name} ===`);
    const buf = await sharp(path.join(samplesDir, a.file))
      .resize({ width: 1500, withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
    try {
      const res = await extractPlot(buf.toString("base64"), "image/jpeg", "rough_sketch");
      const rows = compare(a.expected, res.raw);
            const flagged: string[] = (res.raw as any).requires_review ?? [];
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
      console.log(`  flagged requires_review: [${(res.raw as any).requires_review?.join(", ") ?? ""}]`);
      if (a.note) console.log(`  NOTE: ${a.note}`);
      if (a.must_not) console.log(`  CHECK BY EYE (must not): ${a.must_not.join(" / ")}`);
      totalOk += ok;
      total += rows.length;
      summary.push(`${a.file.padEnd(36)} ${ok}/${rows.length}`);
      results.push({ file: a.file, rows, raw: res.raw, model: res.model, promptVersion: res.promptVersion });
    } catch (err) {
      console.log("  FAILED:", (err as Error).message);
      summary.push(`${a.file.padEnd(36)} FAILED`);
    }
    await new Promise((r) => setTimeout(r, 8000));
  }

  console.log("\n================ SUMMARY ================");
  summary.forEach((s) => console.log(s));
  if (total) console.log(`\nOverall: ${totalOk}/${total} fields correct (${Math.round((100 * totalOk) / total)}%)`);

  const outDir = path.join(root, "eval", "results");
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  fs.writeFileSync(path.join(outDir, `run-${stamp}.json`), JSON.stringify(results, null, 2));
  console.log(`Saved full results to eval/results/run-${stamp}.json`);
}
main();