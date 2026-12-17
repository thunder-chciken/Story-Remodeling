/**
 * Sends the estimate email with the PDF attached through Resend.
 * Env: RESEND_API_KEY, EMAIL_FROM ("Story Remodeling <estimates@yourdomain.com>"),
 *      optional EMAIL_REPLY_TO, optional APP_SEND_KEY (if set, the app must send it in x-app-key).
 */
export async function POST(req: Request) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    return Response.json({ ok: false, code: "not_configured", error: "Email sending is not set up yet." }, { status: 501 });
  }
  const required = process.env.APP_SEND_KEY;
  if (required && req.headers.get("x-app-key") !== required) {
    return Response.json({ ok: false, code: "unauthorized", error: "This device is not allowed to send email." }, { status: 401 });
  }

  let body: { to?: string; cc?: string[]; subject?: string; html?: string; text?: string; filename?: string; pdfBase64?: string; replyTo?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const to = (body.to ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return Response.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
  const cc = [...new Set((Array.isArray(body.cc) ? body.cc : []).map((x) => String(x).trim()).filter((x) => x && x.toLowerCase() !== to.toLowerCase()))];
  if (cc.length > 5 || cc.some((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) return Response.json({ ok: false, error: "Check the Copies emails." }, { status: 400 });
  if (!body.pdfBase64 || body.pdfBase64.length > 4_000_000) return Response.json({ ok: false, error: "PDF missing or too large." }, { status: 400 });

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      cc: cc.length ? cc : undefined,
      reply_to: body.replyTo || process.env.EMAIL_REPLY_TO || undefined,
      subject: (body.subject ?? "Your estimate").slice(0, 200),
      html: body.html,
      text: body.text,
      attachments: [{ filename: (body.filename ?? "estimate.pdf").slice(0, 120), content: body.pdfBase64 }],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return Response.json({ ok: false, error: (data as { message?: string }).message ?? "Email provider error" }, { status: 502 });
  }
  return Response.json({ ok: true, id: (data as { id?: string }).id });
}
