import fs from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import sharp from "sharp";
import { extractPlot } from "../src/lib/ai/extractPlot";

loadEnvConfig(process.cwd());

const dir = path.join(process.cwd(), "eval", "samples");
const only = process.argv[2]; // optional: part of a file name, e.g. "sketch1"

const files = fs
  .readdirSync(dir)
  .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
  .filter((f) => !only || f.includes(only));

async function main() {
  if (files.length === 0) {
    console.log("No matching files found in", dir);
    return;
  }
  for (const file of files) {
    console.log("\n==============", file, "==============");
    const resized = await sharp(path.join(dir, file))
      .resize({ width: 1500, withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
    try {
      const result = await extractPlot(
        resized.toString("base64"),
        "image/jpeg",
        "rough_sketch"
      );
      console.log("model:", result.model, "| prompt version:", result.promptVersion);
      console.log(JSON.stringify(result.raw, null, 2));
    } catch (err) {
      console.log("FAILED:", err);
    }
    // wait 8 seconds between calls to stay under the free-tier rate limit
    await new Promise((r) => setTimeout(r, 8000));
  }
}
main();
