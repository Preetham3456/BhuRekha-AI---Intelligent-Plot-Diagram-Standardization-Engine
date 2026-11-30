export type DeviceOrientationReading = {
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
  absolute: boolean;
  webkitCompassHeading?: number | null;
};

function normalizeDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/** Converts the heading of the phone's top edge into north's angle from page-up. */
export function northDirectionFromPhoneHeading(phoneHeading: number): number {
  const rounded = Math.round(normalizeDegrees(360 - phoneHeading) * 10) / 10;
  return rounded >= 360 ? 0 : rounded;
}

/** Returns the compass bearing of the phone's top edge, or null without absolute sensor data. */
export function calculateCompassHeading(reading: DeviceOrientationReading): number | null {
  const webkitHeading = reading.webkitCompassHeading;
  if (typeof webkitHeading === "number" && Number.isFinite(webkitHeading)) {
    return normalizeDegrees(webkitHeading);
  }

  const { alpha, beta, gamma, absolute } = reading;
  if (!absolute || alpha === null || beta === null || gamma === null ||
    !Number.isFinite(alpha) || !Number.isFinite(beta) || !Number.isFinite(gamma)) {
    return null;
  }

  // DeviceOrientation uses Z-X'-Y'' rotations. This is the device's top-edge
  // vector projected onto the earth's east/north plane.
  const radians = Math.PI / 180;
  const alphaRad = alpha * radians;
  const betaRad = beta * radians;
  const east = -Math.cos(betaRad) * Math.sin(alphaRad);
  const north = Math.cos(alphaRad) * Math.cos(betaRad);
  if (Math.hypot(east, north) < 0.15) return null;

  return normalizeDegrees(Math.atan2(east, north) / radians);
}

export const PHOTO_CORNER_LABELS = [
  "Start / NW corner",
  "NE corner",
  "SE corner",
  "SW corner",
  "Site photo",
] as const;

export function nextPhotoCornerLabel(current: string): string {
  const index = PHOTO_CORNER_LABELS.indexOf(current as (typeof PHOTO_CORNER_LABELS)[number]);
  if (index < 0 || index === PHOTO_CORNER_LABELS.length - 1) return "Site photo";
  return PHOTO_CORNER_LABELS[index + 1];
}
