// Feature 2 on/off (auto checkout Mon-Fri at 8h). Can be on together with a Scheduled day plan;
// on a plan's date the plan wins (see seedToday).
import { NextResponse, after } from "next/server";
import { sql } from "@/lib/db.ts";
import { requireEmployee } from "@/lib/session.ts";
import { ist } from "@/lib/time.ts";
import { runTick } from "@/lib/engine.ts";

export const maxDuration = 120; // after(runTick) may wait on a cold HRMS

export async function POST(req: Request) {
  const r = await requireEmployee();
  if ("error" in r) return r.error;
  const { mode } = await req.json().catch(() => ({}));
  if (mode !== "auto" && mode !== "off") return NextResponse.json({ error: "Invalid mode" }, { status: 400 });

  await sql`UPDATE employees SET mode = ${mode}, updated_at = now() WHERE id = ${r.emp.id}`;
  // Turning auto on recalculates today's auto run from scratch (even a finished one); a day plan run is left alone.
  if (mode === "auto") await sql`DELETE FROM daily_runs WHERE employee_id = ${r.emp.id} AND run_date = ${ist().date} AND kind = 'auto'`;
  else await sql`DELETE FROM daily_runs WHERE employee_id = ${r.emp.id} AND run_date = ${ist().date} AND kind = 'auto' AND status = 'waiting'`;
  after(runTick); // read worked hours from HRMS and set the checkout time now
  return NextResponse.json({ ok: true, mode });
}
