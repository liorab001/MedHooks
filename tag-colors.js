/* MedHooks non-strict tag coloring helper.
 * Groups common medical tags into soft, calm color families and colors each post
 * according to its most significant (highest-frequency) tag. Unknown or rare tags
 * deterministically receive a pleasant fallback color so the system stays flexible.
 */
(function attachMedHooksTagColors(root) {
  const PALETTE_KEYS = [
    "teal",
    "indigo",
    "sky",
    "rose",
    "violet",
    "amber",
    "emerald"
  ];

  // Non-strict domain pairings so related tags share a harmonious hue family.
  const DOMAIN_COLORS = {
    // Pharmacology core
    pharmacology: "indigo",
    drug: "indigo",
    "beta-blocker": "indigo",
    pharmacokinetics: "indigo",
    pharmacodynamics: "indigo",
    toxicology: "indigo",
    // Renal & fluids
    renal: "sky",
    kidney: "sky",
    nephrology: "sky",
    diuretic: "sky",
    electrolyte: "sky",
    fluid: "sky",
    // Cardio & vascular
    cardiology: "rose",
    cardiac: "rose",
    heart: "rose",
    vascular: "rose",
    hypertension: "rose",
    arrhythmia: "rose",
    // Micro & ID
    microbiology: "emerald",
    antibiotic: "emerald",
    antimicrobial: "emerald",
    sepsis: "emerald",
    bacteria: "emerald",
    virus: "emerald",
    fungal: "emerald",
    infection: "emerald",
    doxycycline: "emerald",
    tetracycline: "emerald",
    // Neuro, ANS & Psych
    neurology: "violet",
    psychiatry: "violet",
    cns: "violet",
    ans: "violet",
    autonomic: "violet",
    antidepressant: "violet",
    parkinson: "violet",
    dopamine: "violet",
    brain: "violet",
    // Endocrine & metabolic
    endocrine: "amber",
    hormone: "amber",
    diabetes: "amber",
    thyroid: "amber",
    adrenal: "amber",
    stress: "amber",
    metabolic: "amber"
  };

  function hashString(value) {
    let hash = 0;
    const str = String(value || "");
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
    }
    return Math.abs(hash);
  }

  function normalizeKey(tag, normalizeFn) {
    if (typeof normalizeFn === "function") return normalizeFn(tag);
    return String(tag || "").trim().toLowerCase().replace(/^#+/, "").replace(/\s+/g, "-");
  }

  function getTagColorFamily(tag, normalizeFn) {
    const key = normalizeKey(tag, normalizeFn);
    if (!key) return "teal";
    if (Object.prototype.hasOwnProperty.call(DOMAIN_COLORS, key)) {
      return DOMAIN_COLORS[key];
    }
    // Soft substring hint for compound tags like "beta-blocker-toxicity" or "renal-tubule"
    for (const [domainKey, family] of Object.entries(DOMAIN_COLORS)) {
      if (domainKey.length >= 4 && key.includes(domainKey)) {
        return family;
      }
    }
    return PALETTE_KEYS[hashString(key) % PALETTE_KEYS.length];
  }

  function getPrimaryTagForPost(tags, tagCounts, normalizeFn) {
    if (!Array.isArray(tags) || tags.length === 0) return "";
    const getCount = key => {
      if (!tagCounts) return 0;
      if (typeof tagCounts.get === "function") return Number(tagCounts.get(key)) || 0;
      return Number(tagCounts[key]) || 0;
    };

    const candidates = tags
      .map(raw => {
        const key = normalizeKey(raw, normalizeFn);
        const count = getCount(key);
        const hasDomain = Object.prototype.hasOwnProperty.call(DOMAIN_COLORS, key);
        return { raw: String(raw), key, count, hasDomain };
      })
      .filter(item => item.key);

    if (candidates.length === 0) return "";

    candidates.sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (a.hasDomain !== b.hasDomain) return a.hasDomain ? -1 : 1;
      return a.key.localeCompare(b.key);
    });
    return candidates[0].key;
  }

  function getPostColorFamily(tags, tagCounts, normalizeFn) {
    const primary = getPrimaryTagForPost(tags, tagCounts, normalizeFn);
    return primary ? getTagColorFamily(primary, normalizeFn) : "teal";
  }

  const api = Object.freeze({
    PALETTE_KEYS,
    getTagColorFamily,
    getPrimaryTagForPost,
    getPostColorFamily
  });

  root.MedHooksTagColors = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
