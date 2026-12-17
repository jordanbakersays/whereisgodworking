// POST /api/admin/login  -> 200 if the password header is right (checked by _middleware.js)
export const onRequestPost = () => Response.json({ ok: true });
