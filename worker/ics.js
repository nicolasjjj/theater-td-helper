// /api/ics → Apple（iCloud）公開行事曆代抓：瀏覽器不能直接讀 icloud.com。
// 只准 iCloud 公開行事曆這一種網址；不記錄、不儲存連結和內容。
export async function ics(request) {
  if (request.method !== "POST") return new Response("method", { status: 405 });
  const body = await request.json().catch(() => ({}));
  let u;
  try { u = new URL(String(body.url || "").replace(/^webcal:/i, "https:")); } catch (e) { return new Response("bad_url", { status: 400 }); }
  if (u.protocol !== "https:" || !/^(p\d+-)?caldav\.icloud\.com$/i.test(u.hostname) || u.port || !u.pathname.startsWith("/published/")) return new Response("bad_url", { status: 400 });
  const r = await fetch(u.href, { redirect: "manual", headers: { Accept: "text/calendar" } });
  if (!r.ok) return new Response("fetch_failed", { status: 502 });
  const text = await r.text();
  if (text.length > 3000000) return new Response("too_big", { status: 413 });
  return new Response(text, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-store" } });
}
