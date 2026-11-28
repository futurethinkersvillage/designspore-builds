import { NextRequest, NextResponse } from "next/server";

// Sign-up for the shared land map (/build/get).
// 1) emails Mike the sign-up, 2) sends the person a confirmation,
// 3) best-effort upsert into Mission Control CRM (tag "build-map").

const MC_BASE = process.env.MC_BASE_URL || "https://mc.designspore.co";

function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const name = String(body.name ?? "").trim().slice(0, 120);
  const email = String(body.email ?? "").trim().slice(0, 200);
  const role = String(body.role ?? "").trim().slice(0, 80);
  const country = String(body.country ?? "").trim().slice(0, 80);
  const idea = String(body.idea ?? "").trim().slice(0, 280);
  const consent = body.consent === true;

  if (!name || !email || !role) {
    return NextResponse.json({ error: "Please fill in your name, email and role." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  }
  if (!consent) {
    return NextResponse.json({ error: "Please tick the box so we can email you the setup instructions." }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[build-signup] RESEND_API_KEY not set");
    return NextResponse.json({ error: "Sign-up is not available right now." }, { status: 500 });
  }

  const row = (k: string, v: string) =>
    `<tr><td style="padding:8px;border:1px solid #eee;font-weight:bold;width:140px">${k}</td><td style="padding:8px;border:1px solid #eee">${esc(v) || "—"}</td></tr>`;

  const adminRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Portal.Place <noreply@portal.place>",
      to: ["mike@futurethinkers.org"],
      reply_to: email,
      subject: `Build map sign-up: ${name} (${role})`,
      html: `<h2>New /build sign-up</h2><table style="border-collapse:collapse;font-family:sans-serif;font-size:14px">${row("Name", name)}${row("Email", email)}${row("Role", role)}${row("Country", country)}${row("First idea", idea)}</table>`,
    }),
  });
  if (!adminRes.ok) {
    console.error("[build-signup] Resend admin error:", await adminRes.text());
    return NextResponse.json({ error: "Couldn't sign you up. Please try again." }, { status: 500 });
  }

  // Confirmation to the person (failure here doesn't fail the sign-up).
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Mike & Euvie at Portal.Place <noreply@portal.place>",
      to: [email],
      subject: "You're on the list for the Wells Gray 3D map",
      html: `<div style="font-family:sans-serif;font-size:15px;line-height:1.6;color:#222;max-width:560px">
<p>Hi ${esc(name.split(" ")[0])},</p>
<p>Thanks for signing up. The 3D map of our 400 acres in Clearwater, BC, Canada is being packaged now.</p>
<p>When it's ready you'll get a one-line setup to paste into Claude and a short quick-start guide by email, and you'll hear first when competitions open.</p>
<p>Until then, you can walk the real site on our <a href="https://portal.place/tour">virtual tour</a>.</p>
<p>Mike &amp; Euvie<br/>Portal.Place</p>
</div>`,
    }),
  }).catch((e) => console.error("[build-signup] confirmation email failed:", e));

  // Best-effort CRM upsert.
  const mcToken = process.env.MC_INTERNAL_API_TOKEN;
  if (mcToken) {
    try {
      const r = await fetch(`${MC_BASE}/api/internal/contacts/upsert`, {
        method: "POST",
        headers: { Authorization: `Bearer ${mcToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          location: country || undefined,
          source: "portal-build-signup",
          tags: ["build-map", slug(role)],
          businesses: ["portal.place"],
          notes: idea ? `First idea: ${idea}` : undefined,
          customFields: { buildRole: role, signedUpAt: new Date().toISOString() },
          match: { email },
        }),
      });
      if (!r.ok) console.error("[build-signup] MC upsert failed:", r.status, await r.text());
    } catch (e) {
      console.error("[build-signup] MC upsert error:", e);
    }
  }

  return NextResponse.json({ ok: true });
}
