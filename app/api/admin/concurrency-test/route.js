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

    const sourceUrl = "https://concurrency-test.invalid/" + randomUUID();
    const created = await query(
      "INSERT INTO sources(name,url,kind,category,country,created_at) VALUES($1,$2,'rss','ulusal','TR',$3) RETURNING id,version::text AS version",
      ["Temporary concurrency probe", sourceUrl, now()]
    );
    const probe = created.rows[0];
    let sameRecord;
    try {
      const update = (category) => query(
        "UPDATE sources SET category=$1, version=version+1 WHERE id=$2 AND version=$3 RETURNING id",
        [category, probe.id, probe.version]
      );
      const [a, b] = await Promise.all([update("yerel"), update("ulusal")]);
      const affected = a.rowCount + b.rowCount;
      sameRecord = { writesAccepted: affected, conflictsDetected: 2 - affected, passed: affected === 1 };
    } finally {
      await query("DELETE FROM sources WHERE id=$1", [probe.id]).catch(() => {});
    }
    const allPassed = passed && sameRecord.passed;
    return json({
      passed: allPassed,
      tests: {
        parallelJsonbMerge: { passed, writesCompleted: first.rowCount + second.rowCount, bothFieldsPreserved: passed },
        sameRecordVersionConflict: sameRecord,
      },
      elapsedMs: Date.now() - startedAt,
      note: allPassed
        ? "Farklı alanlar korundu; aynı kayda gelen iki eski sürümlü yazmadan yalnızca biri kabul edildi."
        : "Eşzamanlılık testlerinden en az biri başarısız oldu.",
    }, allPassed ? 200 : 500);
  } finally {
    await query("DELETE FROM kv WHERE key=$1", [key]).catch(() => {});
  }
});
