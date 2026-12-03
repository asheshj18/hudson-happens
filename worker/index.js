// Handles POST /api/subscribe -> adds the email to a Resend audience.
// Everything else is served by the static assets (see wrangler.jsonc: run_worker_first only for /api/*).
// Secrets (set in Cloudflare, never in git): RESEND_SIGNUP_KEY. Optional: RESEND_AUDIENCE_ID.
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/subscribe") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);

    // Only accept submissions from our own pages.
    const origin = request.headers.get("origin") || "";
    if (origin && !/^https:\/\/(www\.)?hudsonhappens\.com$/.test(origin) && !/localhost|127\.0\.0\.1/.test(origin)) {
      return json({ ok: false, error: "Forbidden" }, 403);
    }

    let data = {};
    try { data = await request.json(); } catch { return json({ ok: false, error: "Bad request" }, 400); }

    // Honeypot: real people leave this empty. Pretend success to bots.
    if (data.company) return json({ ok: true });

    const email = String(data.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
      return json({ ok: false, error: "Please enter a valid email address." }, 400);
    }
    if (!env.RESEND_SIGNUP_KEY) return json({ ok: false, error: "Signup isn't set up yet." }, 503);

    const endpoint = env.RESEND_AUDIENCE_ID
      ? `https://api.resend.com/audiences/${encodeURIComponent(env.RESEND_AUDIENCE_ID)}/contacts`
      : "https://api.resend.com/contacts";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_SIGNUP_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ email, unsubscribed: false }),
    });
    if (res.ok) return json({ ok: true });
    // Resend may report an existing contact as an error; treat that as success.
    const text = await res.text();
    if (res.status === 409 || /already exists/i.test(text)) return json({ ok: true });
    console.log("resend error", res.status, text.slice(0, 300));
    return json({ ok: false, error: "Something went wrong. Please try again." }, 502);
  },
};
