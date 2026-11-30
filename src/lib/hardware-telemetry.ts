import { createSupabaseServerClient } from "./supabase/server";

export type HardwareTelemetryStream = "mavlink" | "nmea" | "wokwi";

export function isHardwareSessionId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function readHardwareTelemetry<T>(
  stream: HardwareTelemetryStream,
  sessionId: string,
  limit: number,
): Promise<T[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("read_hardware_telemetry", {
    p_stream: stream,
    p_session_id: sessionId,
    p_limit: limit,
  });
  if (error) throw error;
  return (data ?? []).map((row: { payload: T }) => row.payload);
}

export async function appendHardwareTelemetry<T extends { id: string }>(
  stream: HardwareTelemetryStream,
  sessionId: string,
  payload: T,
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("append_hardware_telemetry", {
    p_stream: stream,
    p_session_id: sessionId,
    p_payload: payload,
  });
  if (error) throw error;
}

export async function appendHardwareTelemetryBatch<T extends { id: string }>(
  stream: HardwareTelemetryStream,
  sessionId: string,
  payloads: T[],
): Promise<void> {
  if (payloads.length === 0) return;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("append_hardware_telemetry_batch", {
    p_stream: stream,
    p_session_id: sessionId,
    p_payloads: payloads,
  });
  if (error) throw error;
}

export async function clearHardwareTelemetry(
  stream: HardwareTelemetryStream,
  sessionId: string,
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("clear_hardware_telemetry", {
    p_stream: stream,
    p_session_id: sessionId,
  });
  if (error) throw error;
}
