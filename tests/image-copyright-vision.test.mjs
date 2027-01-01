import test from "node:test";
import assert from "node:assert/strict";
import { inspectImageForCopyright, IMAGE_COPYRIGHT_SCREENING_VERSION, isImageVisionQuotaBlocked } from "../supabase/functions/_shared/image-copyright-vision.mjs";

function response(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, headers: new Headers({ "x-request-id": "req_test" }), json: async () => payload };
}

test("vision inspector returns advisory signal for textbook page cues", async () => {
  const result = await inspectImageForCopyright({
    apiKey: "test-key",
    imageDataUrl: "data:image/png;base64,AAAA",
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.store, false);
      assert.equal(body.model, "gpt-4.1-mini");
      assert.ok(body.input[1].content.some((part) => part.type === "input_image"));
      return response({ id: "resp_test", model: "gpt-4.1-mini", output: [{ content: [{ type: "output_text", text: JSON.stringify({ classification:"likely_textbook_page", risk:"high", confidence:0.94, evidence:"Dense typeset page with figure number and publisher footer.", regions:"full image", needs_human_review:true }) }] }] });
    },
  });
  assert.equal(result.status, "complete");
  assert.equal(result.version, IMAGE_COPYRIGHT_SCREENING_VERSION);
  assert.equal(result.signals.length, 1);
  assert.match(result.signals[0].uncertainty, /not a legal finding/i);
});

test("vision inspector does not flag original student work", async () => {
  const result = await inspectImageForCopyright({
    apiKey: "test-key",
    imageDataUrl: "data:image/png;base64,AAAA",
    fetchImpl: async () => response({ output: [{ content: [{ type:"output_text", text: JSON.stringify({ classification:"likely_original_student_work", risk:"low", confidence:0.9, evidence:"Handwritten original diagram.", regions:"center", needs_human_review:false }) }] }] }),
  });
  assert.equal(result.status, "complete");
  assert.deepEqual(result.signals, []);
});

test("vision inspector fails closed on malformed output and provider errors", async () => {
  const malformed = await inspectImageForCopyright({ apiKey:"x", imageDataUrl:"data:image/png;base64,AA==", fetchImpl:async()=>response({output:[]}) });
  assert.equal(malformed.status, "incomplete");
  const unavailable = await inspectImageForCopyright({ apiKey:"x", imageDataUrl:"data:image/png;base64,AA==", fetchImpl:async()=>response({},429) });
  assert.equal(unavailable.status, "incomplete");
  const unauthorized = await inspectImageForCopyright({
    apiKey:"x",
    imageDataUrl:"data:image/png;base64,AA==",
    fetchImpl:async()=>response({ error: {
      message: "Do not retain this raw provider message in moderation metadata.",
      type: "authentication_error",
      code: "invalid_api_key",
    } },401),
  });
  assert.equal(unauthorized.status, "incomplete");
  assert.equal(unauthorized.http_status, 401);
  assert.equal(unauthorized.provider_error_code, "invalid_api_key");
  assert.equal(unauthorized.provider_error_type, "authentication_error");
  assert.doesNotMatch(JSON.stringify(unauthorized), /raw provider message/);
});


test("vision quota exhaustion is recognized for automatic retry suppression", () => {
  assert.equal(isImageVisionQuotaBlocked({
    status: "incomplete",
    provider_error_code: "credit_balance_exhausted",
  }), true);
  assert.equal(isImageVisionQuotaBlocked({
    status: "incomplete",
    provider_error_type: "insufficient_quota",
  }), true);
  assert.equal(isImageVisionQuotaBlocked({
    status: "incomplete",
    provider_error_type: "invalid_request_error",
    http_status: 401,
  }), false);
  assert.equal(isImageVisionQuotaBlocked({
    status: "complete",
    provider_error_code: "credit_balance_exhausted",
  }), false);
});
