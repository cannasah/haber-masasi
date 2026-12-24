import { randomUUID } from "node:crypto";
import { query, now } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

// Admin-only temporary database probe. Uses a unique kv key and always removes it.
export const POST = wrap(async (req) => {
  const auth = await authorize(req, "system.manage");
  if (auth.response) return auth.response;

  const key = "__hm_concurrency_test_" + randomUUID();
  const startedAt = Date.now();

  try {
    await query(
      "INSERT INTO kv(key, value, updated_at) VALUES($1, '{}'::jsonb, $2)",
      [key, now()]
    );

    const write = (patch) => query(
      `UPDATE kv
          SET value = kv.value || $2::jsonb,
              updated_at = $3
        WHERE key = $1
        RETURNING value`,
      [key, JSON.stringify(patch), now()]
    );

    const [first, second] = await Promise.all([
      write({ probeA: "written-by-request-A" }),
      write({ probeB: "written-by-request-B" }),
    ]);

    const checked = await query("SELECT value FROM kv WHERE key=$1", [key]);
    const value = checked.rows[0]?.value || {};
    const passed =
      value.probeA === "written-by-request-A" &&
      value.probeB === "written-by-request-B";

    return json({
      passed,
      test: "parallel-jsonb-merge",
      writesCompleted: first.rowCount + second.rowCount,
      bothFieldsPreserved: passed,
      elapsedMs: Date.now() - startedAt,
      note: passed
        ? "İki eşzamanlı farklı alan güncellemesi de korundu."
        : "Eşzamanlı güncellemelerden en az biri kayboldu.",
    }, passed ? 200 : 500);
  } finally {
    await query("DELETE FROM kv WHERE key=$1", [key]).catch(() => {});
  }
});
