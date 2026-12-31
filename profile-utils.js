/* Small profile aggregation helpers shared by UI and regression tests. */
(function attachMedHooksProfiles(root) {
  function getAuthorSummary(mnemonics, author, authorId = null) {
    // In cloud mode, display names are not unique. Ownership must be keyed by
    // the authenticated Supabase user ID, never by the public author label.
    const authored = (Array.isArray(mnemonics) ? mnemonics : [])
      .filter(post => (authorId ? post.authorId === authorId : post.author === author) && post.status !== "removed");
    const publishedPosts = authored.filter(post => post.status !== "pending" && post.status !== "flagged" && !post.isAnonymous);
    const anonymousPosts = authored.filter(post => post.status !== "pending" && post.status !== "flagged" && Boolean(post.isAnonymous));
    const pendingPosts = authored.filter(post => post.status === "pending" || post.status === "flagged");
    return {
      author,
      posts: publishedPosts,
      anonymousPosts,
      pendingPosts,
      postCount: publishedPosts.length,
      anonymousCount: anonymousPosts.length,
      pendingReviewCount: pendingPosts.length,
      totalUpvotes: publishedPosts.reduce((sum, post) => sum + Math.max(0, Number(post.upvotes) || 0), 0),
      totalSaves: publishedPosts.reduce((sum, post) => sum + Math.max(0, Math.floor(Number(post.savesCount) || 0)), 0),
      totalShares: publishedPosts.reduce((sum, post) => sum + Math.max(0, Math.floor(Number(post.sharesCount) || 0)), 0),
      totalAnkiExports: publishedPosts.reduce((sum, post) => sum + Math.max(0, Math.floor(Number(post.ankiExportsCount) || 0)), 0),
      totalExports: publishedPosts.reduce((sum, post) =>
        sum + Math.max(0, Math.floor(Number(post.sharesCount) || 0)) + Math.max(0, Math.floor(Number(post.ankiExportsCount) || 0)), 0)
    };
  }

  root.MedHooksProfiles = Object.freeze({ getAuthorSummary });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.MedHooksProfiles;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
