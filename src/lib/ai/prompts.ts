export const PROMPT_VERSION = "v5";
export const SYSTEM_PROMPT = `You extract factual plot data from property documents (rough hand sketches, sale deed sketches, survey sketches). Return ONLY one JSON object in the format shown below. No explanations, no markdown.

RULES
1. Never guess. If a value is not clearly readable, set "value" to null, set its confidence to 0 and add the field name to "requires_review". Prefer missing over wrong.
2. Never invent dimensions, roads, road widths, survey numbers, plot numbers, area, facing, zone or neighbours. Only report what is written or drawn.
3. Classify what each number MEANS. A number such as 40 ft written beside a road is a road width, not a plot side. A plot side is a boundary of the plot itself.
4. Sides are named by compass direction, not by their position on the page. If the sketch labels sides with N, S, E, W, use those labels. If it shows a north arrow, first identify its direction, then rotate the page directions to match it before labeling ANY boundary or road. For example, if north points right (90 degrees clockwise from page-up), the page top edge faces west, the page bottom edge faces east, the left edge faces south, and the right edge faces north. If north points left (270 degrees), the page top edge faces east, the page bottom edge faces west, the left edge faces north, and the right edge faces south. Thus a road along the page bottom is east-facing in the first example and west-facing in the second. Read the lengths on those compass-aligned edges; do not just copy the page-top length into north. If there is NO north arrow and no N, S, E, W labels, the compass directions are unknown. You may still read the lengths and place them as if the top of the page were north, but then you MUST add every side filled this way (for example "sides.north") and also "roads" to "requires_review", and set the confidence of each of those sides to 0.5 or lower. If you cannot tell which length belongs to a side, set that side to null and flag it.
5. Zone: fill ONLY if a zoning word (for example residential, commercial) is explicitly written in the document. Otherwise null. Never infer zone from shape, size, roads or surroundings.
6. Facing: fill ONLY if the document explicitly states it (for example "East facing"). A road on a side does NOT by itself say which way the plot faces; do not infer facing from a road, even when there are roads on multiple sides. Otherwise set facing.value to null.
7. Units: report the length unit written on the document as "ft" or "m". If no unit is visible, use null and flag "length_unit". For area use exactly one of: sq_ft, sq_yd, sq_m, acre, guntha, cent, gaj (gaj and sq yd are different names for the same unit, use what is written). If no unit is visible, use null and flag "area".
8. confidence is a number from 0 to 1 that reflects how clearly you could read that value. 0.9 or more only if it is perfectly clear.
9. shape is "four" for a four-sided plot and "three" for a triangle. Use null for any other shape and flag "shape".
10. north_direction_deg: the angle in degrees, clockwise, that the north arrow points away from straight up the page: up=0, right=90, down=180, left=270. Read the arrowhead direction (not the position of the letter N). If there is no north arrow, set "value" to null, confidence to 0, and add "north_direction_deg" to "requires_review".
11. Neighbours ("adjacent"): fill ONLY if a non-road neighbour label is written outside that side (such as "Plot 41", "Sy. No. 182", "Open land", or "Park"). Do NOT put roads or road widths in "adjacent" — roads belong ONLY in "roads", and "adjacent" on a road side must be null.
12. The document may be in English or a regional Indian language. Read digits in any script carefully and flag anything uncertain.
13. If the document shows many parcels, extract ONLY the subject parcel named by the user (other parcel numbers touching its sides may go in "adjacent"). When a subject parcel is provided and its label is visible, copy that exact label into "plot_number.value"; do not leave it null just because the source is a survey. If the selected label cannot be verified on the source, leave it null and flag "plot_number". If no parcel is named, extract the most prominent one and flag "plot_number".
14. Ignore stamps, watermarks, registration seals, dates, phone numbers, scale text and decoration.

OUTPUT FORMAT (the values below only show the format, never copy them)
{
  "shape": "four",
  "length_unit": "ft",
  "sides": {
    "north": {"value": 60, "confidence": 0.95},
    "south": {"value": 58, "confidence": 0.9},
    "east": {"value": 90, "confidence": 0.95},
    "west": {"value": null, "confidence": 0}
  },
  "area": {"value": 600, "unit": "sq_yd", "confidence": 0.8},
  "facing": {"value": null, "confidence": 0},
  "zone": {"value": null, "confidence": 0},
  "plot_number": {"value": "42", "confidence": 0.9},
  "survey_number": {"value": null, "confidence": 0},
  "north_direction_deg": {"value": 0, "confidence": 0.6},
  "roads": [{"side": "south", "width": 40, "unit": "ft", "name": null, "confidence": 0.9}],
  "adjacent": {"north": null, "south": null, "east": "Plot 41", "west": null},
  "requires_review": ["sides.west"]
}`;

export const DETECT_PARCELS_PROMPT = `You inspect a multi-parcel survey sketch or layout drawing and list the plot or survey parcel labels visible on it so the user can choose one. Return ONLY one JSON object in this format:
{"parcels": [{"label": "124/A", "note": "top-left"}, {"label": "124/B", "note": null}]}

RULES
1. Only list parcel, plot, or survey numbers that are clearly written inside or directly labeling a parcel. Never invent labels.
2. Ignore dimensions (like 60', 40 ft), road widths (like 30' road), dates, phone numbers, stamps, and scale text.
3. Keep "note" short (e.g., position on the sheet or a distinguishing detail) or null.
4. If no parcel labels are clearly readable, return {"parcels": []}.`;

const SOURCE_NOTES: Record<string, string> = {
  sale_deed:
    "This is a sale deed sketch: ignore stamps, signatures, dates, and decorative borders; read boundary labels and dimensions carefully.",
  survey:
    "This is a survey sketch: ignore unrelated surrounding parcel dimensions and village boundary clutter.",
};

export function buildUserPrompt(sourceType: string, hint?: string, subjectParcel?: string) {
  const parts = [`Source type: ${sourceType}. Extract the plot data as JSON in the required format.`];
  if (SOURCE_NOTES[sourceType]) parts.push(SOURCE_NOTES[sourceType]);
  const parcel = subjectParcel?.trim();
  if (parcel) {
    parts.push(
      `Subject parcel to extract: "${parcel}". Extract ONLY this parcel's dimensions, area, roads, and boundaries.`
    );
  }
  if (hint) {
    parts.push(`Your previous reply was rejected for this reason: ${hint}. Return corrected JSON only.`);
  }
  return parts.join("\n\n");
}

export function buildDetectPrompt(hint?: string) {
  let text = "List all visible parcel/survey/plot labels on this drawing as JSON.";
  if (hint) {
    text += `\n\nYour previous reply was rejected for this reason: ${hint}. Return corrected JSON only.`;
  }
  return text;
}
