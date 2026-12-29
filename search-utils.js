/* MedHooks browse search helpers shared by the prototype and regression tests. */
(function attachMedHooksSearch(root) {
  const STOP_WORDS = new Set([
    "a", "an", "and", "are", "as", "at", "be", "been", "being", "but",
    "by", "for", "from", "had", "has", "have", "he", "her", "hers",
    "him", "his", "i", "if", "in", "into", "is", "it", "its", "may",
    "me", "more", "most", "my", "no", "not", "of", "on", "or", "our",
    "ours", "she", "so", "than", "that", "the", "their", "them",
    "there", "these", "they", "this", "those", "to", "too", "up",
    "us", "was", "we", "were", "what", "when", "where", "which",
    "who", "will", "with", "you", "your"
  ]);

  function tokenize(value) {
    return String(value ?? "")
      .normalize("NFKC")
      .toLocaleLowerCase()
      .match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) || [];
  }

  function matchesMnemonic(mnemonic, rawQuery, includePostContent = true, normalizeTagKey = value => String(value).toLowerCase()) {
    const query = String(rawQuery ?? "").trim().toLocaleLowerCase();
    if (!query) return true;

    const normalizedQuery = normalizeTagKey(query);
    const tags = Array.isArray(mnemonic.tags) ? mnemonic.tags : [];
    const matchesTag = Boolean(normalizedQuery) && tags.some(tag => {
      const key = normalizeTagKey(tag);
      return key === normalizedQuery || key.includes(normalizedQuery);
    });
    if (matchesTag) return true;
    if (!includePostContent) return false;

    const searchableText = [
      mnemonic.title,
      mnemonic.hook,
      mnemonic.explanation
    ].map(value => String(value ?? "").toLocaleLowerCase()).join(" ");
    if (searchableText.includes(query)) return true;

    // Multi-word searches are AND matches: every entered word must appear
    // somewhere in the post, but the words do not have to be adjacent.
    const queryWords = tokenize(query);
    const contentWords = new Set(tokenize(searchableText));
    return queryWords.length > 0 && queryWords.every(word =>
      Array.from(contentWords).some(contentWord => contentWord.includes(word))
    );
  }

  function getSearchSuggestions(mnemonics, rawQuery, includePostContent = true, limit = 7) {
    const input = String(rawQuery ?? "");
    // A trailing whitespace means the current word is complete and the user
    // has moved on to the next word; do not keep suggesting the previous one.
    if (!input || /\s$/u.test(input)) return [];
    const trimmed = input.trimEnd();
    if (!trimmed) return [];
    const rawPrefix = trimmed.split(/\s+/).pop() || "";
    const prefix = rawPrefix
      .normalize("NFKC")
      .toLocaleLowerCase()
      .replace(/^[^\p{L}\p{N}]+/u, "");
    if (!prefix) return [];

    const postSets = new Map();
    const add = (word, postId) => {
      if (word.length < 2 || STOP_WORDS.has(word) || !word.startsWith(prefix) || word === prefix) return;
      if (!postSets.has(word)) postSets.set(word, new Set());
      postSets.get(word).add(postId);
    };

    (Array.isArray(mnemonics) ? mnemonics : []).forEach((post, index) => {
      const postId = post.id ?? String(index);
      const tags = Array.isArray(post.tags) ? post.tags : [];
      tags.forEach(tag => tokenize(tag).forEach(word => add(word, postId)));
      if (includePostContent) {
        [post.title, post.hook, post.explanation]
          .forEach(text => tokenize(text).forEach(word => add(word, postId)));
      }
    });

    return Array.from(postSets.entries())
      .map(([term, ids]) => ({ term, postCount: ids.size }))
      .sort((a, b) => b.postCount - a.postCount || a.term.localeCompare(b.term))
      .slice(0, Math.max(0, limit));
  }

  root.MedHooksSearch = Object.freeze({ tokenize, matchesMnemonic, getSearchSuggestions });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.MedHooksSearch;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
