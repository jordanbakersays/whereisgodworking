// Cloudflare Worker entry: serves the site from /public and the API below.
// Reuses the same handlers as the Pages Functions in /functions, so either setup works.
import * as pins from "../functions/api/pins.js";
import * as login from "../functions/api/admin/login.js";
import * as pinById from "../functions/api/admin/pins/[id].js";
import { onRequest as adminAuth } from "../functions/api/admin/_middleware.js";

const json = (data, status) => Response.json(data, { status });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");
    const method = request.method;
    const base = { request, env, ctx, params: {} };

    if (path === "/api/pins") {
      if (method === "GET") return pins.onRequestGet(base);
      if (method === "POST") return pins.onRequestPost(base);
      return json({ error: "Method not allowed." }, 405);
    }

    if (path.startsWith("/api/admin/")) {
      let handler = null;
      const m = path.match(/^\/api\/admin\/pins\/([^/]+)$/);
      if (path === "/api/admin/login" && method === "POST") handler = () => login.onRequestPost(base);
      else if (m && method === "DELETE") handler = () => pinById.onRequestDelete({ ...base, params: { id: m[1] } });
      if (!handler) return json({ error: "Not found." }, 404);
      return adminAuth({ ...base, next: handler });
    }

    if (path.startsWith("/api/")) return json({ error: "Not found." }, 404);

    return env.ASSETS.fetch(request);
  },
};
