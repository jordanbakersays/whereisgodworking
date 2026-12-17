// DELETE /api/admin/pins/:id  -> removes one pin
export async function onRequestDelete({ params, env }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id < 1) return Response.json({ error: "Bad pin id." }, { status: 400 });
  const { meta } = await env.DB.prepare("DELETE FROM pins WHERE id = ?").bind(id).run();
  if (!meta.changes) return Response.json({ error: "That pin was already removed." }, { status: 404 });
  return Response.json({ ok: true, id });
}
