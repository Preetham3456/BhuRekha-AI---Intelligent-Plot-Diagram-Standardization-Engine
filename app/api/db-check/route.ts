import { NextResponse } from "next/server";
import { supabase } from "../../../src/lib/db";

export async function GET() {
  const { count, error } = await supabase
    .from("plots")
    .select("id", { count: "exact", head: true });

  if (error) {
    return NextResponse.json(
      { ok: false, message: error.message, code: error.code },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true, rows: count });
}