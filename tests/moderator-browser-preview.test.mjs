import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const html = readFileSync(
  new URL("../MedHooks - Community Mnemonics Hub Prototype.html", import.meta.url),
  "utf8",
);

test("moderator image preview allows HTTPS and loopback-only HTTP test URLs", () => {
  assert.ok(html.includes("/^https:\\/\\//i.test(post.imageData)"));
  assert.ok(html.includes("^http:\\/\\/(?:127\\.0\\.0\\.1|localhost|\\[::1\\])"));
});
