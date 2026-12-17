// Every /api/admin/* request needs the admin password in the "x-admin-password" header.
// Set it in Cloudflare Pages > Settings > Variables and Secrets as ADMIN_PASSWORD (or in .dev.vars locally).
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return new Uint8Array(buf);
}

export async function onRequest({ request, env, next }) {
  const expected = env.ADMIN_PASSWORD;
  if (!expected) {
    return Response.json({ error: "Admin password is not set up yet." }, { status: 503 });
  }
  const given = request.headers.get("x-admin-password") || "";
  // Compare hashes so the check takes the same time whatever was typed.
  const [a, b] = await Promise.all([sha256(given), sha256(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  if (diff !== 0) {
    return Response.json({ error: "Wrong password." }, { status: 401 });
  }
  const res = await next();
  res.headers.set("cache-control", "no-store");
  return res;
}
