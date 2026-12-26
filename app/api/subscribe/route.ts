import { NextResponse } from "next/server";

/**
 * Pop-up → Kit, server side.
 *
 * The browser posts here, never to Kit directly, for two reasons:
 *
 * 1. Kit's v4 API key must not reach the browser. It is full account access.
 * 2. No third-party script on the page. Kit's embed would be another
 *    assets-from-someone-else dependency, and we already watched Calendly's
 *    script get blocked and take the booking section down with it.
 *
 * Subscribing through the FORM endpoint (not /v4/subscribers) is deliberate:
 * it is the form that owns the incentive email carrying the guide, and forms
 * are free and unlimited on Kit's free plan. Nothing here touches a sequence.
 */

const KIT = "https://api.kit.com/v4";

export async function POST(req: Request) {
  const apiKey = process.env.KIT_API_KEY;
  const formId = process.env.KIT_FORM_ID;

  if (!apiKey || !formId) {
    console.error("[subscribe] KIT_API_KEY or KIT_FORM_ID is not set");
    return NextResponse.json(
      { error: "The signup form isn't connected yet." },
      { status: 503 },
    );
  }

  let email = "";
  let trap = "";
  try {
    const body = (await req.json()) as { email?: unknown; company?: unknown };
    email = typeof body.email === "string" ? body.email.trim() : "";
    trap = typeof body.company === "string" ? body.company : "";
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  // Honeypot: a real person never fills a field they cannot see. Answer 200 so
  // the bot has nothing to learn from the response.
  if (trap) return NextResponse.json({ ok: true });

  // Deliberately loose. Strict email regexes reject valid addresses, and Kit
  // validates properly on its end anyway.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  }

  try {
    const res = await fetch(`${KIT}/forms/${formId}/subscribers`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Kit-Api-Key": apiKey },
      body: JSON.stringify({ email_address: email }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      // Log the status, never the key or the full response — it can echo input.
      console.error(`[subscribe] Kit returned ${res.status}`);
      return NextResponse.json(
        { error: "We couldn't sign you up just then. Try again in a moment." },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    console.error("[subscribe] Kit request failed or timed out");
    return NextResponse.json(
      { error: "We couldn't sign you up just then. Try again in a moment." },
      { status: 502 },
    );
  }
}
