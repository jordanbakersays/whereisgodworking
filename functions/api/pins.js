import { CATEGORY_KEYS } from "../_categories.js";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

// Round to 4 decimals (about 11 m). Enough for a pin, and we never keep more precision than we show.
const round = (n) => Math.round(n * 1e4) / 1e4;

// GET /api/pins  -> every pin (location, category, date). No addresses exist to return.
export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    "SELECT id, lat, lng, category, created_at FROM pins ORDER BY created_at DESC LIMIT 5000"
  ).all();
  return json({ pins: results });
}

// POST /api/pins  {lat, lng, category}
export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const lat = Number(body?.lat);
  const lng = Number(body?.lng);
  const category = String(body?.category ?? "");

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return json({ error: "Please choose a spot on the map." }, 400);
  }
  if (!CATEGORY_KEYS.includes(category)) {
    return json({ error: "Please choose what happened." }, 400);
  }

  const pin = await env.DB.prepare(
    "INSERT INTO pins (lat, lng, category) VALUES (?, ?, ?) RETURNING id, lat, lng, category, created_at"
  )
    .bind(round(lat), round(lng), category)
    .first();

  return json({ pin }, 201);
}
