const test = require("node:test");
const assert = require("node:assert/strict");
const { getAuthorSummary } = require("../profile-utils.js");

const posts = [
  { id: "MH-1", author: "@student", upvotes: 10 },
  { id: "MH-2", author: "@student", upvotes: 4 },
  { id: "MH-3", author: "@student", upvotes: 99, status: "pending" },
  { id: "MH-4", author: "@student", upvotes: 20, status: "removed" },
  { id: "MH-5", author: "@other", upvotes: 50 },
  { id: "MH-6", author: "@student", upvotes: 33, status: "published", isAnonymous: true }
];

test("profile summary counts published posts and received upvotes only", () => {
  const profile = getAuthorSummary(posts, "@student");
  assert.equal(profile.postCount, 2);
  assert.equal(profile.totalUpvotes, 14);
  assert.deepEqual(profile.posts.map(post => post.id), ["MH-1", "MH-2"]);
});

test("profile summary exposes own pending review count separately", () => {
  const profile = getAuthorSummary(posts, "@student");
  assert.equal(profile.pendingReviewCount, 1);
  assert.deepEqual(profile.pendingPosts.map(post => post.id), ["MH-3"]);
});

test("profile summary excludes anonymous posts from public totals and tracks them separately", () => {
  const profile = getAuthorSummary(posts, "@student");
  assert.equal(profile.anonymousCount, 1);
  assert.deepEqual(profile.anonymousPosts.map(post => post.id), ["MH-6"]);
  assert.equal(profile.posts.some(post => post.id === "MH-6"), false);
});
