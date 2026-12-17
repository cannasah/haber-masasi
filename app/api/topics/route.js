import { json, wrap } from "@/lib/api";
import { allTopics, createTopic } from "@/lib/topics";

export const dynamic = "force-dynamic";

export const GET = wrap(async () => json(await allTopics()));

export const POST = wrap(async (req) => {
  const b = await req.json().catch(() => ({}));
  try {
    return json(await createTopic(b.label, b.keywords));
  } catch (e) {
    if (e.status) return json({ error: e.message }, e.status);
    throw e;
  }
});
