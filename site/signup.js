// Email signup form (footer + homepage). Posts to /api/subscribe.
(() => {
  document.addEventListener("submit", async (ev) => {
    const f = ev.target;
    if (!f.matches || !f.matches("[data-signup]")) return;
    ev.preventDefault();
    const msg = f.querySelector(".signup-msg"), btn = f.querySelector("button");
    const say = (t, ok) => { msg.textContent = t; msg.dataset.ok = ok ? "1" : "0"; };
    btn.disabled = true; say("Sending…", true);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: f.email.value, company: f.company.value }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok) { say("You're on the list. Look out for our next email.", true); f.email.value = ""; }
      else say(j.error || "Something went wrong. Please try again.", false);
    } catch { say("Couldn't connect. Please try again.", false); }
    btn.disabled = false;
  });
})();
