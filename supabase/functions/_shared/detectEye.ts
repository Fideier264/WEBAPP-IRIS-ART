/**
 * Pre-flight check: reject images that do not clearly show a human eye/iris
 * before expensive enhance/analyze Gemini calls.
 */

export type EyeDetectionResult =
  | { hasEye: true; confidence: number }
  | { hasEye: false; confidence: number; reason: string };

const DEFAULT_DETECT_MODEL = "gemini-2.5-flash";

function detectModel(): string {
  return Deno.env.get("GEMINI_EYE_DETECT_MODEL")?.trim() || DEFAULT_DETECT_MODEL;
}

/** Set GEMINI_EYE_DETECT=0 to skip (debug only). */
export function isEyeDetectEnabled(): boolean {
  const raw = Deno.env.get("GEMINI_EYE_DETECT")?.trim().toLowerCase();
  if (raw === "0" || raw === "false" || raw === "off") return false;
  return true;
}

export class NoEyeDetectedError extends Error {
  readonly code = "NO_EYE_DETECTED" as const;
  constructor(message = "NO_EYE_DETECTED") {
    super(message);
    this.name = "NoEyeDetectedError";
  }
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Returns whether the image clearly contains a human eye (iris visible).
 * On API failure, fails open only if GEMINI_EYE_DETECT_FAIL_OPEN=1; otherwise rejects.
 */
export async function detectHumanEyeInImage(opts: {
  apiKey: string;
  base64: string;
  mimeType: string;
}): Promise<EyeDetectionResult> {
  const model = detectModel();
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const prompt =
    "You are a strict gate for an iris-art app. Look at this photo (usually a cropped close-up).\n" +
    "Decide if a HUMAN eye is clearly visible with an identifiable iris (colored ring around the pupil).\n" +
    "Accept: close-up of one human eye, iris mostly visible, eyelid/brow ok.\n" +
    "Reject: no eye, landscape, food, pets only, body/face too far, sunglasses covering iris, " +
    "drawing/cartoon without a real iris, blank/blur, closed eyelid with no iris visible.\n" +
    "Respond with ONLY JSON: {\"hasEye\":boolean,\"confidence\":number,\"reason\":string}\n" +
    "confidence is 0..1. reason is short English.";

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": opts.apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: opts.mimeType.startsWith("image/") ? opts.mimeType : "image/jpeg",
                data: opts.base64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
      },
    }),
  });

  const rawText = await resp.text();
  if (!resp.ok) {
    console.error("detectEye: Gemini HTTP", resp.status, rawText.slice(0, 400));
    if (Deno.env.get("GEMINI_EYE_DETECT_FAIL_OPEN") === "1") {
      return { hasEye: true, confidence: 0 };
    }
    throw new Error(`Eye detection failed: HTTP ${resp.status}`);
  }

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error("Eye detection returned invalid JSON envelope.");
  }

  const parts = (data as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  })?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts)
    ? parts.map((p) => (typeof p?.text === "string" ? p.text : "")).join("\n")
    : "";
  const parsed = extractJsonObject(text) ?? extractJsonObject(rawText);
  if (!parsed) {
    console.warn("detectEye: could not parse model JSON", text.slice(0, 300));
    if (Deno.env.get("GEMINI_EYE_DETECT_FAIL_OPEN") === "1") {
      return { hasEye: true, confidence: 0 };
    }
    throw new Error("Eye detection returned unparseable response.");
  }

  const hasEye = parsed.hasEye === true;
  const confidenceRaw = typeof parsed.confidence === "number" ? parsed.confidence : 0;
  const confidence = Math.max(0, Math.min(1, confidenceRaw));
  const reason =
    typeof parsed.reason === "string" && parsed.reason.trim()
      ? parsed.reason.trim().slice(0, 200)
      : hasEye
        ? "ok"
        : "no human iris visible";

  // Require both hasEye and a modest confidence so borderline junk is rejected.
  const minConf = Number.parseFloat(Deno.env.get("GEMINI_EYE_DETECT_MIN_CONFIDENCE") ?? "0.55");
  const threshold = Number.isFinite(minConf) ? Math.max(0.35, Math.min(0.95, minConf)) : 0.55;

  if (hasEye && confidence >= threshold) {
    return { hasEye: true, confidence };
  }
  return { hasEye: false, confidence, reason };
}

export async function assertHumanEyeOrThrow(opts: {
  apiKey: string;
  base64: string;
  mimeType: string;
}): Promise<void> {
  if (!isEyeDetectEnabled()) {
    console.log("detectEye: skipped (GEMINI_EYE_DETECT off)");
    return;
  }
  const result = await detectHumanEyeInImage(opts);
  if (!result.hasEye) {
    console.log("detectEye: rejected", result);
    throw new NoEyeDetectedError(
      `NO_EYE_DETECTED: ${"reason" in result ? result.reason : "no human iris visible"}`,
    );
  }
  console.log("detectEye: accepted", { confidence: result.confidence });
}
