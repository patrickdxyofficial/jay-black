/* The Private Conversation pages (Jay 28-12-26; build.py build_conversation): Jay's four questions, his consent box,
   SUBMIT RESPONSES, then /private-conversation/thank-you.

   He is never asked who he is. On /private-conversation Calendly puts his booking in the address (its "Pass event
   details to your redirected page"); on /private-conversation/questions his own link from the email carries ?k=. What
   says who he is goes with his answers. His name and email are taken out of the address bar straight away, so they are
   not left in his history or seen over his shoulder; Calendly's id for him stays, so a reload still knows him.

   What he writes is kept in this tab (sessionStorage) until it is sent. The answers go to the address in data-endpoint;
   on this PC (localhost or the WiFi address) to serve.py instead. */
(() => {
  const form = document.getElementById("c");
  if (!form) return;
  const FROM_CALENDLY = ["invitee_uuid", "invitee_email", "invitee_full_name", "invitee_first_name", "invitee_last_name",
                         "event_type_uuid", "event_type_name", "event_start_time", "event_end_time"];
  const page = form.dataset.page;
  const items = [...form.querySelectorAll(".q-item")];
  const answers = items.map((i) => i.querySelector(".q-in"));
  const tick = form.querySelector(".c-tick");
  const consent = form.querySelector(".c-consent");
  const button = form.querySelector(".q-btn");
  const fail = form.querySelector(".q-fail");
  const local = /^(localhost|127\.|192\.168\.|10\.|\[::1\])/.test(location.hostname);
  const endpoint = local ? "/api/conversation" : form.dataset.endpoint;
  const touch = matchMedia("(pointer: coarse)").matches;
  let sending = false;

  const asked = new URLSearchParams(location.search);
  const booking = {};
  for (const name of page === "email" ? ["k"] : FROM_CALENDLY) {
    const v = (asked.get(name) || "").trim();
    if (v) booking[name] = v.slice(0, 300);
  }
  const KEY = "jab-conversation:" + (booking.invitee_uuid || booking.k || "");
  let kept = null;
  try { kept = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (_) {}
  if (kept && kept.booking) for (const n in kept.booking) if (!booking[n]) booking[n] = kept.booking[n];
  const keep = () => {
    try { sessionStorage.setItem(KEY, JSON.stringify({ booking, answers: answers.map((f) => f.value) })); } catch (_) {}
  };
  if (kept && Array.isArray(kept.answers)) answers.forEach((f, i) => { if (typeof kept.answers[i] === "string") f.value = kept.answers[i]; });
  keep();
  if (page === "booking" && location.search) {
    const id = booking.invitee_uuid;
    history.replaceState(null, "", location.pathname + (id ? "?invitee_uuid=" + encodeURIComponent(id) : ""));
  }

  const show = (box, field, good) => {
    box.querySelector(".q-err").hidden = good;
    field.setAttribute("aria-invalid", good ? "false" : "true");
    return good;
  };
  form.addEventListener("input", (ev) => {
    keep();
    const box = ev.target.closest(".q-item, .c-consent");     // a message goes as soon as he starts to put it right
    if (box && !box.querySelector(".q-err").hidden) show(box, ev.target, true);
  });

  // everything at once; the page goes to the first thing to put right. On a phone nothing is focused for him: that
  // pops the keyboard up unasked
  function check() {
    const bad = items.filter((item, i) => !show(item, answers[i], answers[i].value.trim().length > 0));
    if (!show(consent, tick, tick.checked)) bad.push(consent);
    if (!bad.length) return true;
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    scrollTo(0, Math.max(0, bad[0].getBoundingClientRect().top + scrollY - 16));
    if (!touch) bad[0].querySelector(".q-in, .c-tick").focus({ preventScroll: true });
    return false;
  }

  async function send() {
    sending = true;
    button.disabled = true;
    fail.hidden = true;
    const data = { page, booking, consent: consent.querySelector("span").textContent.trim(), answers: answers.map((f) => f.value.trim()) };
    try {
      if (!endpoint) throw new Error("no address to send to");
      const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
                                          body: JSON.stringify(data), redirect: "follow" });
      const out = await res.json();
      if (!res.ok || !out.ok) throw new Error(out.error || "status " + res.status);
      try { sessionStorage.removeItem(KEY); } catch (_) {}
      form.reset();
      location.replace("/private-conversation/thank-you");     // replace: Back does not bring him to an empty form
    } catch (_) {
      fail.hidden = false;      // his answers stay where they are: the button sends them again
      sending = false;
      button.disabled = false;
    }
  }

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!sending && check()) send();
  });
})();
