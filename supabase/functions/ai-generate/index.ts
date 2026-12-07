import { admin, fail, HttpError, isUuid, requireRole, requireUser } from "../_shared/auth.ts";
import { cors, json } from "../_shared/cors.ts";

const SYSTEM = "You help social media creators. Reply with ONLY valid JSON: no markdown fences, no commentary. Never invent statistics, search volumes, trend claims or performance numbers.";
const str = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
const list = (x: unknown, n: number, max = 80) => (Array.isArray(x) ? x.map((v) => str(v, max)).filter(Boolean).slice(0, n) : []);
const tag = (s: string) => "#" + s.replace(/^#+/, "").replace(/\s+/g, "");
const tags = (x: unknown, n: number) => list(x, n, 40).map(tag).filter((t) => t.length > 1);

function parse(text: string) {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  if (s < 0 || e < s) throw new HttpError(502, "The AI returned an unexpected answer. Try again.");
  try { return JSON.parse(text.slice(s, e + 1)); } catch { throw new HttpError(502, "The AI returned an unexpected answer. Try again."); }
}

async function ask(prompt: string): Promise<Record<string, unknown>> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("AI_MODEL") ?? "claude-sonnet-5-5", max_tokens: 1800, system: SYSTEM, messages: [{ role: "user", content: prompt }] }),
  });
  if (!r.ok) { console.error("anthropic error", r.status, (await r.text()).slice(0, 300)); throw new HttpError(502, "The AI service returned an error. Try again later."); }
  const j = await r.json();
  return parse((j.content ?? []).map((c: { text?: string }) => c.text ?? "").join(""));
}

const ctx = (b: Record<string, unknown>) =>
  `Video topic: ${str(b.about, 1200)}\nNiche: ${str(b.niche, 100) || "not given"}\nAudience: ${str(b.audience, 150) || "not given"}\nKeywords from the creator: ${str(b.keywords, 200) || "none"}\nWrite in: ${str(b.language, 30) || "English"}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const user = await requireUser(req);
    const b = await req.json();
    if (b.action === "status") return json({ configured: Boolean(Deno.env.get("ANTHROPIC_API_KEY")) });
    if (!Deno.env.get("ANTHROPIC_API_KEY")) throw new HttpError(503, "AI isn’t set up yet. The workspace owner needs to add an ANTHROPIC_API_KEY secret.");
    if (!isUuid(b.workspaceId)) throw new HttpError(400, "Invalid request.");
    const db = admin();
    await requireRole(db, user.id, b.workspaceId, ["owner", "admin", "editor", "social_manager"]);

    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await db.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
    if ((count ?? 0) >= 10) throw new HttpError(429, "You’re generating too quickly. Wait a minute and try again.");
    await db.from("ai_usage").insert({ user_id: user.id });

    if (b.action === "titles") {
      const out = await ask(`${ctx(b)}\n\nWrite exactly 3 different video titles, each under 70 characters and each with a different angle. Return {"options":[{"title":"","why":"one short sentence on the angle"}]}`);
      const options = (Array.isArray(out.options) ? out.options : []).map((o: Record<string, unknown>) => ({ title: str(o.title, 100), why: str(o.why, 200) })).filter((o: { title: string }) => o.title).slice(0, 3);
      return json({ options });
    }
    if (b.action === "descriptions") {
      const out = await ask(`${ctx(b)}\nChosen title: ${str(b.title, 100)}\n\nWrite platform-specific text. Return {"youtube":{"description":"max 1200 chars, no < or > characters","tags":["up to 12 tags"]},"instagram":{"caption":"max 1800 chars","hashtags":["5 to 10"]},"tiktok":{"caption":"max 150 chars","hashtags":["3 to 6"]},"facebook":{"caption":"max 600 chars"}}`);
      const o = out as Record<string, Record<string, unknown>>;
      return json({
        youtube: { description: str(o.youtube?.description, 5000).replace(/[<>]/g, ""), tags: list(o.youtube?.tags, 12, 40) },
        instagram: { caption: str(o.instagram?.caption, 2200), hashtags: tags(o.instagram?.hashtags, 10) },
        tiktok: { caption: str(o.tiktok?.caption, 2200), hashtags: tags(o.tiktok?.hashtags, 6) },
        facebook: { caption: str(o.facebook?.caption, 2200) },
      });
    }
    if (b.action === "hashtags") {
      const out = await ask(`${ctx(b)}\nChosen title: ${str(b.title, 100)}\n\nSuggest hashtags and search keywords. Do not say any hashtag is trending and do not give numbers. Return {"broad":["5 broad hashtags"],"niche":["5 niche hashtags"],"topic":["5 topic-specific hashtags"],"keywords":["10 search keywords, plain words"]}`);
      return json({ broad: tags(out.broad, 6), niche: tags(out.niche, 6), topic: tags(out.topic, 6), keywords: list(out.keywords, 12, 60) });
    }
    if (b.action === "ideas") {
      const recent = list(b.recent, 10, 100), top = Array.isArray(b.top) ? b.top.slice(0, 5).map((t: Record<string, unknown>) => `${str(t.title, 100)} (${Number(t.views) || 0} views)`) : [];
      const out = await ask(`Niche: ${str(b.niche, 100) || "not given"}\nAudience: ${str(b.audience, 150) || "not given"}\nWrite in: ${str(b.language, 30) || "English"}\nRecent video titles: ${recent.join("; ") || "none"}\nTop videos with real view counts: ${top.join("; ") || "none available"}\n\nSuggest exactly 5 fresh video ideas. In "why", refer only to the data above; if no data was given, explain from the niche and audience only. Return {"ideas":[{"title":"","why":"one sentence","format":"short | long | series"}]}`);
      const ideas = (Array.isArray(out.ideas) ? out.ideas : []).map((i: Record<string, unknown>) => ({ title: str(i.title, 120), why: str(i.why, 220), format: str(i.format, 20) })).filter((i: { title: string }) => i.title).slice(0, 5);
      return json({ ideas });
    }
    throw new HttpError(400, "Unknown action.");
  } catch (e) { return fail(e); }
});
