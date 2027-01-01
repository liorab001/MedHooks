export function buildModerationInputs(posts) {
  if (!Array.isArray(posts)) {
    throw new TypeError("Moderation inputs must be built from an array of posts.");
  }

  // The Moderations API treats an array of strings as independent inputs.
  // An array of { type: "text", text } objects is one multimodal input.
  return posts.map((post) => [
    post?.title,
    post?.hook,
    post?.explanation,
    ...(Array.isArray(post?.tags) ? post.tags : []),
  ].filter((value) => typeof value === "string" && value.trim().length > 0).join("\n\n"));
}

export function validateModerationResults(payload, expectedCount) {
  const results = Array.isArray(payload?.results) ? payload.results : [];

  if (results.length !== expectedCount) {
    return {
      ok: false,
      expected: expectedCount,
      received: results.length,
      reason: "result_count_mismatch",
    };
  }

  for (let index = 0; index < results.length; index += 1) {
    const result = results[index];
    const validObject = (value) => value !== null
      && typeof value === "object"
      && !Array.isArray(value);

    if (
      typeof result?.flagged !== "boolean"
      || !validObject(result.categories)
      || !validObject(result.category_scores)
    ) {
      return {
        ok: false,
        expected: expectedCount,
        received: results.length,
        invalidIndex: index,
        reason: "malformed_result",
      };
    }
  }

  return { ok: true, results };
}

export { getJwtRoleFromVerifiedToken } from "../_shared/verified-service-role.mjs";
