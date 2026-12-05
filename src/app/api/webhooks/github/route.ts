import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const payload = await request.text();
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET?.trim();

  if (webhookSecret) {
    const sig = request.headers.get("x-hub-signature-256") ?? "";
    const expected =
      "sha256=" +
      createHmac("sha256", webhookSecret).update(payload).digest("hex");

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }
  }

  const event = request.headers.get("x-github-event") ?? "unknown";
  return NextResponse.json({ ok: true, event });
}
