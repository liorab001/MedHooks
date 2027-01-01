import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_OPENAI_MODERATIONS_ENDPOINT,
  getLocalHandlerServeOptions,
  resolveOpenAIModerationsEndpoint,
} from "../supabase/functions/_shared/moderation-test-config.mjs";

test("hosted/default execution keeps the fixed OpenAI Moderations endpoint", () => {
  assert.equal(
    resolveOpenAIModerationsEndpoint({
      supabaseUrl: "https://example-project.supabase.co",
    }),
    DEFAULT_OPENAI_MODERATIONS_ENDPOINT,
  );
  assert.equal(
    resolveOpenAIModerationsEndpoint({
      supabaseUrl: "http://127.0.0.1:54321",
      override: "",
    }),
    DEFAULT_OPENAI_MODERATIONS_ENDPOINT,
  );
});

test("local HTTP tests can point text moderation at a loopback stub", () => {
  assert.equal(
    resolveOpenAIModerationsEndpoint({
      supabaseUrl: "http://127.0.0.1:54321",
      override: "http://127.0.0.1:8783/v1/moderations",
    }),
    "http://127.0.0.1:8783/v1/moderations",
  );
});

test("a local stub cannot be enabled for a hosted Supabase project", () => {
  assert.throws(
    () => resolveOpenAIModerationsEndpoint({
      supabaseUrl: "https://example-project.supabase.co",
      override: "http://127.0.0.1:8783/v1/moderations",
    }),
    /loopback Supabase/,
  );
});

test("a local Supabase test cannot redirect moderation to an external host", () => {
  assert.throws(
    () => resolveOpenAIModerationsEndpoint({
      supabaseUrl: "http://127.0.0.1:54321",
      override: "https://api.openai.com/v1/moderations",
    }),
    /loopback Supabase/,
  );
});

test("the test endpoint must be loopback HTTP at the exact Moderations path", () => {
  for (const override of [
    "http://localhost:8783/",
    "http://127.0.0.1:8783/v1/responses",
    "http://127.0.0.1:8783/v1/moderations?forward=https://example.com",
    "http://user:pass@127.0.0.1:8783/v1/moderations",
    "file:///tmp/moderations",
  ]) {
    assert.throws(
      () => resolveOpenAIModerationsEndpoint({
        supabaseUrl: "http://127.0.0.1:54321",
        override,
      }),
      /loopback Supabase/,
    );
  }
});

test("handler test ports bind only to loopback and reject hosted backends", () => {
  assert.deepEqual(
    getLocalHandlerServeOptions({
      supabaseUrl: "http://127.0.0.1:54321",
      testPort: "8781",
    }),
    { hostname: "127.0.0.1", port: 8781 },
  );
  assert.deepEqual(getLocalHandlerServeOptions({}), {});
  assert.throws(
    () => getLocalHandlerServeOptions({
      supabaseUrl: "https://example-project.supabase.co",
      testPort: "8781",
    }),
    /loopback Supabase/,
  );
  assert.throws(
    () => getLocalHandlerServeOptions({
      supabaseUrl: "http://127.0.0.1:54321",
      testPort: "80",
    }),
    /between 1024 and 65535/,
  );
});
