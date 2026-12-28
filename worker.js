// Ms. Sabrina website: serves the static site and handles the contact form.
// Contact form messages are emailed through Cloudflare Email Service to the
// verified business Gmail (see send_email in wrangler.jsonc).

const TO = "mssabrinasbilingualplaytime@gmail.com";
const FROM = { email: "website@mssabrina.com", name: "mssabrina.com contact form" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value, max) {
  return (value || "").toString().trim().slice(0, max);
}

function reply(request, ok, status = 200) {
  if ((request.headers.get("Accept") || "").includes("application/json")) {
    return Response.json({ ok }, { status });
  }
  const back = ok ? "/about/?sent=1#contact" : "/about/?error=1#contact";
  return Response.redirect(new URL(back, request.url).toString(), 303);
}

async function handleContact(request, env) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
  }
  let form;
  try {
    form = await request.formData();
  } catch {
    return reply(request, false, 400);
  }
  // Hidden "honeypot" field: real people leave it empty, spam bots fill it in.
  if (clean(form.get("_honey"), 200)) return reply(request, true);

  const name = clean(form.get("name"), 200).replace(/[\r\n]+/g, " ");
  const email = clean(form.get("email"), 200);
  const message = clean(form.get("message"), 5000);
  if (!name || !EMAIL_RE.test(email) || !message) return reply(request, false, 400);

  try {
    await env.EMAIL.send({
      from: FROM,
      to: TO,
      replyTo: { email, name },
      subject: `New message from ${name} (mssabrina.com)`,
      text: `Name: ${name}\nEmail: ${email}\n\n${message}\n\n(Sent from the contact form on mssabrina.com. Click Reply to answer ${name}.)`,
    });
  } catch (err) {
    console.error("Contact form send failed", err && err.code, err && err.message);
    return reply(request, false, 502);
  }
  return reply(request, true);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/contact") return handleContact(request, env);
    return env.ASSETS.fetch(request);
  },
};
