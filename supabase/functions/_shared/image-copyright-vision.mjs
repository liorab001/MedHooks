// Copyright-focused visual triage. AI output is an advisory signal only.
// This module never changes publication state or executes moderation actions.
export const IMAGE_COPYRIGHT_SCREENING_VERSION = "image-copyright-vision-v1.0.0";
export const IMAGE_COPYRIGHT_MODEL = "gpt-4.1-mini";

export function isImageVisionQuotaBlocked(result) {
  return result?.status === "incomplete" &&
    (result.provider_error_code === "credit_balance_exhausted" ||
      result.provider_error_type === "insufficient_quota");
}

const SYSTEM_PROMPT = `You are a conservative copyright-risk triage assistant for a student mnemonic-sharing platform.
Identify visual evidence that an uploaded image may reproduce protected educational material.
High-priority patterns: a photographed/scanned textbook page, cropped page content, commercial study-resource illustration, proprietary diagram, screenshot of a paid question bank or learning platform, or multiple pages assembled into one image.
Distinguish these from original student-made diagrams, handwriting, simple original sketches, and ordinary clinical/educational photographs.
Do not infer infringement from a subject being medically educational or from a brand/resource name alone.
Return only JSON matching the requested schema. Never make a legal conclusion. When uncertain, say uncertain and do not overstate risk.`;

export function buildImageCopyrightPrompt() {
  return `Inspect this image for likely reproduction of copyrighted educational material.
Return JSON with:
{
  "classification": "likely_textbook_page" | "likely_commercial_illustration" | "likely_paid_resource_screenshot" | "likely_original_student_work" | "ordinary_image" | "uncertain",
  "risk": "high" | "medium" | "low" | "uncertain",
  "confidence": number from 0 to 1,
  "evidence": string with concrete visible cues, no invented source attribution,
  "regions": string describing where the cues appear, or empty string,
  "needs_human_review": boolean
}
Flag likely pages, proprietary illustrations and paid-resource screenshots for human review. A merely uncertain image should not be called infringing. Do not identify a publisher unless visible in the image.`;
}

export async function inspectImageForCopyright({ apiKey, imageDataUrl, fetchImpl = fetch }) {
  if (typeof apiKey !== "string" || !apiKey || typeof imageDataUrl !== "string" || !imageDataUrl.startsWith("data:image/")) {
    return { status: "incomplete", error: "Missing API key or valid image data URL." };
  }
  const response = await fetchImpl("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: IMAGE_COPYRIGHT_MODEL,
      store: false,
      max_output_tokens: 350,
      input: [
        { role: "system", content: [{ type: "input_text", text: SYSTEM_PROMPT }] },
        { role: "user", content: [
          { type: "input_text", text: buildImageCopyrightPrompt() },
          { type: "input_image", image_url: imageDataUrl, detail: "high" },
        ] },
      ],
    }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const providerError = payload?.error ?? {};
    const safeProviderCode = typeof providerError.code === "string" && /^[a-z0-9_-]{1,60}$/i.test(providerError.code)
      ? providerError.code.toLowerCase()
      : null;
    const safeProviderType = typeof providerError.type === "string" && /^[a-z0-9_-]{1,60}$/i.test(providerError.type)
      ? providerError.type.toLowerCase()
      : null;
    return {
      status: "incomplete",
      error: `Vision API returned HTTP ${response.status}.`,
      http_status: response.status,
      provider_error_code: safeProviderCode,
      provider_error_type: safeProviderType,
      request_id: response.headers.get("x-request-id"),
    };
  }
  const outputText = (payload?.output || []).flatMap((item) => item?.content || [])
    .filter((item) => item?.type === "output_text" && typeof item.text === "string")
    .map((item) => item.text).join("\n").trim();
  let parsed;
  try {
    const cleaned = outputText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    parsed = JSON.parse(cleaned);
  } catch {
    return { status: "incomplete", error: "Vision model returned malformed structured output.", request_id: payload?.id || null };
  }
  const allowed = new Set(["likely_textbook_page","likely_commercial_illustration","likely_paid_resource_screenshot","likely_original_student_work","ordinary_image","uncertain"]);
  const riskAllowed = new Set(["high","medium","low","uncertain"]);
  if (!allowed.has(parsed.classification) || !riskAllowed.has(parsed.risk) ||
      typeof parsed.confidence !== "number" || parsed.confidence < 0 || parsed.confidence > 1 ||
      typeof parsed.evidence !== "string" || typeof parsed.needs_human_review !== "boolean") {
    return { status: "incomplete", error: "Vision model response failed schema validation.", request_id: payload?.id || null };
  }
  const signal = parsed.needs_human_review && ["likely_textbook_page","likely_commercial_illustration","likely_paid_resource_screenshot"].includes(parsed.classification)
    ? [{
        category: "possible_copyrighted_educational_image",
        priority: parsed.risk === "high" ? "high" : "human_review",
        explanation: "Image inspection found visual cues consistent with reproduced educational material.",
        evidence: parsed.evidence.slice(0, 1000),
        region: typeof parsed.regions === "string" ? parsed.regions.slice(0, 300) : "",
        confidence: parsed.confidence,
        uncertainty: "AI visual triage only; this is not a legal finding. A human moderator must inspect the image and context.",
      }]
    : [];
  return {
    status: "complete",
    version: IMAGE_COPYRIGHT_SCREENING_VERSION,
    model: payload?.model || IMAGE_COPYRIGHT_MODEL,
    classification: parsed.classification,
    risk: parsed.risk,
    confidence: parsed.confidence,
    evidence: parsed.evidence.slice(0, 1000),
    signals: signal,
    request_id: payload?.id || null,
  };
}
