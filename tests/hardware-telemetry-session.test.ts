import { describe, expect, it } from "vitest";
import { isHardwareSessionId } from "../src/lib/hardware-telemetry";

describe("hardware telemetry session IDs", () => {
  it("accepts UUID v4 session IDs", () => {
    expect(isHardwareSessionId("7f5fcd6c-96fc-4d26-81a2-ec4ea269d026")).toBe(true);
  });

  it("rejects missing and malformed session IDs", () => {
    expect(isHardwareSessionId(null)).toBe(false);
    expect(isHardwareSessionId("not-a-session")).toBe(false);
    expect(isHardwareSessionId("7f5fcd6c-96fc-1d26-81a2-ec4ea269d026")).toBe(false);
  });
});
