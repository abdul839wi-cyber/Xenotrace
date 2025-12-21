import { NextResponse } from "next/server";

export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ ok: false, error: "Missing GEMINI_API_KEY" }, { status: 500 });

  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`,
    { method: "GET" }
  );

  const text = await r.text();
  return NextResponse.json({ ok: r.ok, status: r.status, body: text });
}
