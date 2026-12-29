/* Small profile aggregation helpers shared by UI and regression tests. */
(function attachMedHooksProfiles(root) {
  function getAuthorSummary(mnemonics, author) {
    const authored = (Array.isArray(mnemonics) ? mnemonics : [])
      .filter(post => post.author === author && post.status !== "removed");
    const publishedPosts = authored.filter(post => post.status !== "pending" && !post.isAnonymous);
    const anonymousPosts = authored.filter(post => post.status !== "pending" && Boolean(post.isAnonymous));
    const pendingPosts = authored.filter(post => post.status === "pending");
    return {
      author,
      posts: publishedPosts,
      anonymousPosts,
      pendingPosts,
      postCount: publishedPosts.length,
      anonymousCount: anonymousPosts.length,
      pendingReviewCount: pendingPosts.length,
      totalUpvotes: publishedPosts.reduce((sum, post) => sum + Math.max(0, Number(post.upvotes) || 0), 0)
    };
  }

  root.MedHooksProfiles = Object.freeze({ getAuthorSummary });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.MedHooksProfiles;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
