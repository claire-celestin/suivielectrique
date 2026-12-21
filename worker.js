const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/state") {
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
      if (request.method === "GET") {
        const row = await env.DB.prepare("SELECT value FROM app_state WHERE id = 'main'").first();
        return json(row ? JSON.parse(row.value) : null);
      }
      if (request.method === "PUT") {
        const value = await request.json();
        await env.DB.prepare("INSERT INTO app_state (id, value, updated_at) VALUES ('main', ?, datetime('now')) ON CONFLICT(id) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(JSON.stringify(value)).run();
        return json({ ok: true });
      }
      return json({ error: "Method not allowed" }, 405);
    }
    const match = url.pathname.match(/^\/api\/photos\/([A-Za-z0-9_-]{1,120})$/);
    if (match) {
      const key = match[1];
      if (request.method === "PUT") {
        await env.PHOTOS.put(key, request.body, { httpMetadata: { contentType: request.headers.get("content-type") || "image/jpeg" } });
        return json({ ok: true });
      }
      if (request.method === "GET") {
        const object = await env.PHOTOS.get(key);
        return object ? new Response(object.body, { headers: { "content-type": object.httpMetadata?.contentType || "image/jpeg", "cache-control": "private, no-store" } }) : new Response("Not found", { status: 404 });
      }
      if (request.method === "DELETE") {
        await env.PHOTOS.delete(key);
        return json({ ok: true });
      }
      return json({ error: "Method not allowed" }, 405);
    }
    return env.ASSETS.fetch(request);
  }
};

