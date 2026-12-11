import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { isRateLimited } from "@/lib/rate-limit";
import { parseBodyWithLimit } from "@/lib/body-limit";
import { getOpenAIClient } from "@/lib/openai";

export const runtime = "nodejs";

/**
 * POST /api/exam/translate
 * Translates a single exam question stem, options, and optional explanation into clean Hindi
 * while keeping formulas, Unicode symbols, chemical notation, and numerical values intact.
 */
export async function POST(request: Request) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;

  if (await isRateLimited(`translate:${authResult.uid}`, 40, 60_000)) {
    return NextResponse.json(
      { error: "Translation rate limit reached. Please wait a moment." },
      { status: 429 }
    );
  }

  const body = await parseBodyWithLimit(request, "64kb");
  if (body instanceof NextResponse) return body;

  const text = typeof body.text === "string" ? body.text.slice(0, 4000) : "";
  const rawOptions = Array.isArray(body.options) ? body.options.slice(0, 6) : [];
  const explanation =
    typeof body.explanation === "string" ? body.explanation.slice(0, 5000) : "";

  if (!text && rawOptions.length === 0) {
    return NextResponse.json({ error: "Nothing to translate." }, { status: 400 });
  }

  const optionsPayload = rawOptions.map((o: any) => ({
    id: String(o?.id || ""),
    text: typeof o?.text === "string" ? o.text.slice(0, 1000) : "",
  }));

  try {
    const openai = getOpenAIClient();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You translate JEE Main / NEET exam questions into clear academic Devanagari Hindi (exact NTA style). Preserve ALL mathematical symbols, variables (x, y, A, B), chemical formulas (MnO4⁻, H2O, CH3), numbers, units, and line breaks verbatim. Return strict JSON with keys: `text` (string), `options` (object mapping each option id like A/B/C/D to translated string; keep empty strings empty), and `explanation` (string).",
        },
        {
          role: "user",
          content: JSON.stringify({
            text,
            options: optionsPayload,
            ...(explanation ? { explanation } : {}),
          }),
        },
      ],
      max_tokens: 1800,
    });

    const raw = completion.choices[0]?.message?.content || "{}";
    const parsed = JSON.parse(raw);

    return NextResponse.json({
      text: typeof parsed.text === "string" ? parsed.text : text,
      options:
        parsed.options && typeof parsed.options === "object"
          ? parsed.options
          : {},
      ...(explanation && {
        explanation:
          typeof parsed.explanation === "string" ? parsed.explanation : explanation,
      }),
    });
  } catch (err: any) {
    console.error("[exam/translate] Error:", err);
    return NextResponse.json(
      { error: "Hindi translation is temporarily unavailable." },
      { status: 500 }
    );
  }
}
