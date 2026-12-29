/* Lightweight, conservative English-language content flagger.
 * Exact-token matching avoids flagging substrings such as "class" or "assess".
 * This is a review aid, not a complete profanity/slur detector or a decision
 * that a mnemonic is unacceptable. Human context review is required.
 */
(function attachMedHooksContentPolicy(root) {
  const FLAGGED_TERMS = new Set([
    "fuck", "fucks", "fucked", "fucking", "fucker", "fuckers",
    "shit", "shits", "shitty", "bullshit",
    "bitch", "bitches", "bitchy",
    "bastard", "bastards", "asshole", "assholes",
    "motherfucker", "motherfuckers",
    "cunt", "cunts", "whore", "whores"
  ]);

  function findPotentiallyInappropriateTerms(value) {
    const words = String(value ?? "")
      .normalize("NFKC")
      .toLocaleLowerCase()
      .match(/[\p{L}\p{N}]+/gu) || [];
    return Array.from(new Set(words.filter(word => FLAGGED_TERMS.has(word))));
  }

  root.MedHooksContentPolicy = Object.freeze({ findPotentiallyInappropriateTerms });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.MedHooksContentPolicy;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
