/* MedHooks canonical tag normalization.
 * Kept dependency-free so the static prototype and Node tests share this code.
 * The database must enforce uniqueness on canonical_key; fuzzy matching is a
 * suggestion only and must never silently merge tags.
 */
(function attachMedHooksTags(root) {
  const NON_PLURAL_TERMS = new Set([
    "stress", "status", "sepsis", "pancreas", "sinus", "plexus",
    "cns", "ans", "diabetes", "herpes", "lupus", "syphilis",
    "gastritis", "arthritis", "cirrhosis", "triceps", "biceps",
    "quadriceps", "aids", "ards", "sars", "mers", "pcos", "pots",
    "species", "news", "bias", "alias", "gas"
  ]);

  function normalizeTagKey(raw) {
    let clean = String(raw ?? "")
      .normalize("NFKC")
      .trim()
      .replace(/^#+/, "")
      .toLowerCase()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (!clean || clean.length > 80) return "";

    const parts = clean.split("-");
    const last = parts[parts.length - 1];

    if (last.length > 3 && !NON_PLURAL_TERMS.has(last)) {
      if (/(ches|shes|xes|zes|sses)$/.test(last)) {
        parts[parts.length - 1] = last.slice(0, -2);
      } else if (last.endsWith("ies") && last.length > 4) {
        parts[parts.length - 1] = last.slice(0, -3) + "y";
      } else if (
        last.endsWith("s") &&
        !last.endsWith("ss") &&
        !last.endsWith("us") &&
        !last.endsWith("is")
      ) {
        parts[parts.length - 1] = last.slice(0, -1);
      }
    }

    return parts.join("-");
  }

  const api = Object.freeze({ normalizeTagKey });
  root.MedHooksTags = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
