import { json, wrap } from "@/lib/api";
import { allTopics, createTopic } from "@/lib/topics";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export const GET = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  return json(await allTopics());
});

export const POST = wrap(async (req) => {
  const auth = await authorize(req, "topics.manage");
  if (auth.response) return auth.response;
  const b = await req.json().catch(() => ({}));
  try {
    return json(await createTopic(b.label, b.keywords));
  } catch (e) {
    if (e.status) return json({ error: e.message }, e.status);
    throw e;
  }
});
